
<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Console\Scheduling\Schedule;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )

    ->withBroadcasting(
        __DIR__.'/../routes/channels.php',
        [
            'prefix' => 'api',
            'middleware' => ['api', 'auth:sanctum'],
        ],
    )

    ->withMiddleware(function (Middleware $middleware) {

        $middleware->api([
            \Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful::class,
            \App\Http\Middleware\UpdateLastSeen::class,
        ]);

        $middleware->append(
            \Illuminate\Http\Middleware\HandleCors::class,
            \App\Http\Middleware\CrossOriginIsolation::class,
        );

        $middleware->validateCsrfTokens(except: [
            'api/*',
        ]);

    })

    ->withSchedule(function (Schedule $schedule) {

        $schedule->command('messages:delete-expired')
            ->everyMinute();

    })

    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })
    ->create();
