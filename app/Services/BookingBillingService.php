<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\BookingPostEventCharge;
use App\Support\BcccBookingPolicyCatalog;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class BookingBillingService
{
    public function __construct(
        private readonly BookingFinancialSummaryService $financialSummary,
        private readonly BookingPricingService $pricing,
    )
    {
    }

    public function summarize(Booking $booking): array
    {
        $booking->loadMissing(['payments', 'bookingServices.service', 'scheduleSegments', 'postEventCharges']);

        $financial = $this->financialSummary->summarize($booking);
        $pricing = $this->safeFinalPricing($booking);
        $discountTotal = $this->resolveDiscountTotal($booking, $pricing, $financial);
        $baseSubtotal = $this->resolveBaseSubtotal($booking, $pricing, $financial, $discountTotal);
        $baseTotal = $this->resolveBaseTotal($booking, $pricing, $financial, $baseSubtotal, $discountTotal);
        $postEventTotal = $booking->postEventCharges
            ->filter(fn (BookingPostEventCharge $charge): bool => ! in_array($this->normalize($charge->status), ['void', 'waived', 'cancelled', 'canceled'], true))
            ->sum(fn (BookingPostEventCharge $charge): float => $this->money($charge->amount));

        $totalWithPostEvent = $baseTotal + $postEventTotal;
        $paid = $this->money($financial['paid'] ?? 0);
        $pending = $this->money($financial['pending'] ?? 0);
        $requiredDownPayment = $this->resolveRequiredDownPayment($booking, $baseTotal);
        $requiredBond = $this->resolveRequiredBond($booking);
        $balance = max($totalWithPostEvent - $paid, 0);

        return [
            'base_total' => $this->roundMoney($baseTotal),
            'base_subtotal' => $this->roundMoney($baseSubtotal),
            'discount_total' => $this->roundMoney($discountTotal),
            'post_event_total' => $this->roundMoney($postEventTotal),
            'total_with_post_event' => $this->roundMoney($totalWithPostEvent),
            'paid' => $this->roundMoney($paid),
            'pending' => $this->roundMoney($pending),
            'balance' => $this->roundMoney($balance),
            'required_down_payment' => $this->roundMoney($requiredDownPayment),
            'required_bond' => $this->roundMoney($requiredBond),
            'bond_status' => (string) ($booking->bond_status ?: 'pending'),
            'bond_paid' => in_array($this->normalize($booking->bond_status), ['paid', 'posted', 'settled', 'waived'], true),
            'down_payment_paid' => $paid >= $requiredDownPayment && $requiredDownPayment > 0,
            'confirmation_ready' => $paid >= $requiredDownPayment && $requiredDownPayment > 0,
            'balance_due_at' => optional($booking->balance_due_at)->toIso8601String(),
            'down_payment_due_at' => optional($booking->down_payment_due_at)->toIso8601String(),
            'final_computation_locked_at' => optional($booking->final_computation_locked_at)->toIso8601String(),
            'final_computation_meta' => is_array($booking->final_computation_meta ?? null) ? $booking->final_computation_meta : [],
            'policy' => [
                'active_charge_scope' => BcccBookingPolicyCatalog::ACTIVE_CHARGE_SCOPE,
                'discount_privacy' => 'Discounts are only shown on final computation and internal billing review.',
                'excluded_charges' => BcccBookingPolicyCatalog::excludedUserCharges(),
            ],
        ];
    }

    public function lockFinalComputation(Booking $booking, ?int $userId = null, ?string $notes = null): Booking
    {
        return DB::transaction(function () use ($booking, $userId, $notes): Booking {
            $booking->loadMissing(['payments', 'bookingServices.service', 'scheduleSegments', 'postEventCharges']);

            $financial = $this->financialSummary->summarize($booking);
            $pricing = $this->safeFinalPricing($booking);
            $discountTotal = $this->resolveDiscountTotal($booking, $pricing, $financial);
            $baseSubtotal = $this->resolveBaseSubtotal($booking, $pricing, $financial, $discountTotal);
            $baseTotal = $this->resolveBaseTotal($booking, $pricing, $financial, $baseSubtotal, $discountTotal);
            $requiredDownPayment = round($baseTotal * BcccBookingPolicyCatalog::REQUIRED_DOWN_PAYMENT_RATE, 2);
            $requiredBond = BcccBookingPolicyCatalog::REQUIRED_BOND_AMOUNT;

            $payload = [];

            if (Schema::hasColumn('bookings', 'base_subtotal')) {
                $payload['base_subtotal'] = $baseSubtotal;
            }

            if (Schema::hasColumn('bookings', 'discount_total')) {
                $payload['discount_total'] = $discountTotal;
            }

            if (Schema::hasColumn('bookings', 'finalized_total')) {
                $payload['finalized_total'] = $baseTotal;
            }

            if (Schema::hasColumn('bookings', 'required_down_payment_amount')) {
                $payload['required_down_payment_amount'] = $requiredDownPayment;
            }

            if (Schema::hasColumn('bookings', 'required_bond_amount')) {
                $payload['required_bond_amount'] = $requiredBond;
            }

            if (Schema::hasColumn('bookings', 'final_computation_locked_at')) {
                $payload['final_computation_locked_at'] = now();
            }

            if ($userId && Schema::hasColumn('bookings', 'final_computation_locked_by_user_id')) {
                $payload['final_computation_locked_by_user_id'] = $userId;
            }

            if (Schema::hasColumn('bookings', 'final_computation_meta')) {
                $payload['final_computation_meta'] = [
                    'source' => 'admin_finalization',
                    'locked_by_user_id' => $userId,
                    'locked_at' => now()->toIso8601String(),
                    'active_charge_scope' => BcccBookingPolicyCatalog::ACTIVE_CHARGE_SCOPE,
                    'discounts_visible' => true,
                    'discounts_visible_only_on_final_review' => true,
                    'line_items' => $pricing['line_items'] ?? [],
                    'discount_lines' => $pricing['discount_lines'] ?? [],
                    'base_subtotal' => $baseSubtotal,
                    'discount_total' => $discountTotal,
                    'finalized_total' => $baseTotal,
                    'financial_summary' => $financial,
                ];
            }

            if ($notes !== null && Schema::hasColumn('bookings', 'billing_notes')) {
                $payload['billing_notes'] = trim($notes) ?: null;
            }

            $booking->forceFill($payload)->save();

            return $booking->fresh(['payments', 'bookingServices.service', 'postEventCharges']);
        });
    }

    public function updateBilling(Booking $booking, array $data, ?int $userId = null): Booking
    {
        return DB::transaction(function () use ($booking, $data, $userId): Booking {
            $payload = [];

            foreach ([
                'base_subtotal',
                'discount_total',
                'finalized_total',
                'required_down_payment_amount',
                'required_bond_amount',
                'bond_status',
                'bond_waiver_reason',
                'billing_notes',
            ] as $column) {
                if (array_key_exists($column, $data) && Schema::hasColumn('bookings', $column)) {
                    $payload[$column] = is_string($data[$column]) ? trim($data[$column]) : $data[$column];
                }
            }

            $baseSubtotal = $this->money($payload['base_subtotal'] ?? $booking->base_subtotal ?? 0);
            $discountTotal = $this->money($payload['discount_total'] ?? $booking->discount_total ?? 0);
            $incomingFinalTotal = array_key_exists('finalized_total', $payload)
                ? $this->money($payload['finalized_total'])
                : 0.0;
            $autoAdjustedFinalTotal = false;

            if ($baseSubtotal > 0 && $discountTotal > 0 && ($incomingFinalTotal <= 0 || $incomingFinalTotal + 0.00001 >= $baseSubtotal)) {
                $payload['finalized_total'] = max($baseSubtotal - $discountTotal, 0);
                $autoAdjustedFinalTotal = true;
            }

            if ($autoAdjustedFinalTotal && Schema::hasColumn('bookings', 'required_down_payment_amount')) {
                $payload['required_down_payment_amount'] = round(
                    $this->money($payload['finalized_total']) * BcccBookingPolicyCatalog::REQUIRED_DOWN_PAYMENT_RATE,
                    2
                );
            }

            $bondStatus = $this->normalize($payload['bond_status'] ?? $booking->bond_status ?? 'pending');

            if (Schema::hasColumn('bookings', 'bond_paid_at') && in_array($bondStatus, ['paid', 'posted', 'settled'], true)) {
                $payload['bond_paid_at'] = $booking->bond_paid_at ?: now();
            }

            if (Schema::hasColumn('bookings', 'bond_waived_at') && $bondStatus === 'waived') {
                $payload['bond_waived_at'] = $booking->bond_waived_at ?: now();
            }

            if ((bool) ($data['lock_final_computation'] ?? false)) {
                $booking->forceFill($payload)->save();
                return $this->lockFinalComputation($booking->fresh(), $userId, $data['billing_notes'] ?? null);
            }

            if (! empty($payload)) {
                $booking->forceFill($payload)->save();
            }

            return $booking->fresh(['payments', 'bookingServices.service', 'postEventCharges']);
        });
    }

    public function createPostEventCharge(Booking $booking, array $data, ?int $userId = null): BookingPostEventCharge
    {
        return $booking->postEventCharges()->create([
            'category' => $this->normalize($data['category'] ?? 'post_event'),
            'label' => trim((string) $data['label']),
            'amount' => $this->roundMoney($this->money($data['amount'] ?? 0)),
            'status' => $this->normalize($data['status'] ?? 'assessed'),
            'notes' => trim((string) ($data['notes'] ?? '')) ?: null,
            'assessed_at' => now(),
            'assessed_by_user_id' => $userId,
        ]);
    }

    public function updatePostEventCharge(BookingPostEventCharge $charge, array $data): BookingPostEventCharge
    {
        $charge->update([
            'category' => $this->normalize($data['category'] ?? $charge->category ?? 'post_event'),
            'label' => trim((string) ($data['label'] ?? $charge->label)),
            'amount' => $this->roundMoney($this->money($data['amount'] ?? $charge->amount ?? 0)),
            'status' => $this->normalize($data['status'] ?? $charge->status ?? 'assessed'),
            'notes' => array_key_exists('notes', $data) ? (trim((string) $data['notes']) ?: null) : $charge->notes,
        ]);

        return $charge->fresh();
    }

    public function deletePostEventCharge(BookingPostEventCharge $charge): void
    {
        $charge->delete();
    }

    private function resolveRequiredDownPayment(Booking $booking, float $baseTotal): float
    {
        $stored = $this->money($booking->required_down_payment_amount ?? 0);

        if ($stored > 0) {
            return $stored;
        }

        return $baseTotal > 0 ? round($baseTotal * BcccBookingPolicyCatalog::REQUIRED_DOWN_PAYMENT_RATE, 2) : 0.0;
    }

    private function resolveRequiredBond(Booking $booking): float
    {
        $stored = $this->money($booking->required_bond_amount ?? 0);

        return $stored > 0 ? $stored : BcccBookingPolicyCatalog::REQUIRED_BOND_AMOUNT;
    }

    private function safeFinalPricing(Booking $booking): array
    {
        try {
            return $this->pricing->fromBooking($booking, true);
        } catch (\Throwable) {
            return [];
        }
    }

    private function resolveDiscountTotal(Booking $booking, array $pricing, array $financial): float
    {
        $stored = $this->money($booking->discount_total ?? 0);

        if ($stored > 0) {
            return $stored;
        }

        foreach ([
            $pricing['discount_total'] ?? null,
            $financial['discount_total'] ?? null,
            data_get($booking->payment_meta, 'hidden_discount_preview'),
            data_get($booking->payment_meta, 'discount_total'),
        ] as $value) {
            $amount = $this->money($value);

            if ($amount > 0) {
                return $amount;
            }
        }

        return 0.0;
    }

    private function resolveBaseSubtotal(Booking $booking, array $pricing, array $financial, float $discountTotal): float
    {
        $stored = $this->money($booking->base_subtotal ?? 0);
        $pricingGross = $this->money($pricing['gross_total'] ?? 0);

        if ($pricingGross > 0 && (! $booking->final_computation_locked_at || $stored <= 0)) {
            return $pricingGross;
        }

        if ($stored > 0) {
            return $stored;
        }

        if ($pricingGross > 0) {
            return $pricingGross;
        }

        foreach ([
            $financial['base_subtotal'] ?? null,
            data_get($booking->payment_meta, 'estimated_base_total'),
        ] as $value) {
            $amount = $this->money($value);

            if ($amount > 0) {
                return $amount;
            }
        }

        $net = $this->money($pricing['grand_total'] ?? $financial['base_total'] ?? $financial['total'] ?? $booking->finalized_total ?? 0);

        return $net > 0 ? $net + $discountTotal : 0.0;
    }

    private function resolveBaseTotal(Booking $booking, array $pricing, array $financial, float $baseSubtotal, float $discountTotal): float
    {
        $stored = $this->money($booking->finalized_total ?? 0);

        if ($stored > 0 && ! ($discountTotal > 0 && $baseSubtotal > 0 && $stored + 0.00001 >= $baseSubtotal)) {
            return $stored;
        }

        foreach ([
            $pricing['grand_total'] ?? null,
            $pricing['estimated_total'] ?? null,
            $financial['base_total'] ?? null,
            $financial['total'] ?? null,
        ] as $value) {
            $amount = $this->money($value);

            if ($amount > 0) {
                return $amount;
            }
        }

        return max($baseSubtotal - $discountTotal, 0);
    }

    private function normalize(?string $value): string
    {
        $clean = strtolower(trim((string) $value));
        $clean = preg_replace('/[^a-z0-9]+/', '_', $clean) ?: '';

        return trim($clean, '_') ?: 'pending';
    }

    private function money(mixed $value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }

        if (is_numeric($value)) {
            return (float) $value;
        }

        $clean = preg_replace('/[^0-9.\-]/', '', (string) $value);

        return $clean !== '' && is_numeric($clean) ? (float) $clean : 0.0;
    }

    private function roundMoney(float $value): float
    {
        return round($value, 2);
    }
}
