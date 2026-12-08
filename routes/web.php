<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Auth\LoginController;
use App\Models\Post;
use App\Http\Controllers\PostStreamController;

Route::get('/debug-broadcast-auth', function () {
    return response()->json([
        'web_authenticated' => auth('web')->check(),
        'web_user_id' => auth('web')->id(),

        'sanctum_authenticated' => auth('sanctum')->check(),
        'sanctum_user_id' => auth('sanctum')->id(),
    ]);
});

Route::get('/{any?}', function () {
    return view('app');
})->where('any', '.*');

Route::get('/video/stream/{video}', [PostStreamController::class, 'stream'])
    ->name('video.stream')
    ->middleware('signed');



    Route::get('/react-app', function () {
    return view('app');
});



Route::get('/reset-password/{token}', function ($token) {
    $email = request('email');
    return redirect("http://localhost:3000/reset-password?token=$token&email=$email");
})->name('password.reset');


Route::get('/posts-get', function () {
    return Post::all();
});


Route::get('/users', function () {
    return response()->json(['message' => 'Web working']);
});


