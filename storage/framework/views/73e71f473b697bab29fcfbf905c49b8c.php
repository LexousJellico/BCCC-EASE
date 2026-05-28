<!DOCTYPE html>
<html
    lang="<?php echo e(str_replace('_', '-', app()->getLocale())); ?>"
    class="<?php echo \Illuminate\Support\Arr::toCssClasses(['dark' => ($appearance ?? 'system') === 'dark']); ?>"
>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="<?php echo e(csrf_token()); ?>">

        <title inertia><?php echo e(config('app.name', 'BCCC EASE')); ?></title>

        <link rel="icon" type="image/png" href="<?php echo e(asset('marketing/images/logo/bccc-seal.png')); ?>">
        <link rel="shortcut icon" type="image/png" href="<?php echo e(asset('marketing/images/logo/bccc-seal.png')); ?>">
        <link rel="apple-touch-icon" href="<?php echo e(asset('marketing/images/logo/bccc-seal.png')); ?>">
        <meta name="theme-color" content="#14100a">

        <script>
            window.BCCC_EASE = {
                appName: <?php echo json_encode(config('app.name', 'BCCC EASE'), 512) ?>,
                appUrl: <?php echo json_encode(config('app.url'), 15, 512) ?>,
                csrfToken: <?php echo json_encode(csrf_token(), 15, 512) ?>,
            };
        </script>

        <?php echo app('Illuminate\Foundation\Vite')->reactRefresh(); ?>
        <?php echo app('Illuminate\Foundation\Vite')(['resources/js/app.tsx']); ?>
        <?php if (!isset($__inertiaSsrDispatched)) { $__inertiaSsrDispatched = true; $__inertiaSsrResponse = app(\Inertia\Ssr\Gateway::class)->dispatch($page); }  if ($__inertiaSsrResponse) { echo $__inertiaSsrResponse->head; } ?>
    </head>

    <body class="font-sans antialiased">
        <?php if (!isset($__inertiaSsrDispatched)) { $__inertiaSsrDispatched = true; $__inertiaSsrResponse = app(\Inertia\Ssr\Gateway::class)->dispatch($page); }  if ($__inertiaSsrResponse) { echo $__inertiaSsrResponse->body; } elseif (config('inertia.use_script_element_for_initial_page')) { ?><script data-page="app" type="application/json"><?php echo json_encode($page); ?></script><div id="app"></div><?php } else { ?><div id="app" data-page="<?php echo e(json_encode($page)); ?>"></div><?php } ?>
    </body>
</html>
<?php /**PATH C:\xampp\Laravel\FINAL\FINISHING-main\resources\views/app.blade.php ENDPATH**/ ?>