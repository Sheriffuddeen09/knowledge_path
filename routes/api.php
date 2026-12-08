<?php
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\ResetPasswordController;
use App\Http\Controllers\OtpController;
use App\Http\Controllers\AdminChoiceController;
use App\Http\Controllers\TeacherFormController;
use App\Models\User;
use App\Http\Controllers\DashboardController;
use App\Http\Middleware\EnsureTeacherChoice;
use App\Http\Controllers\Api\VideoController;
use App\Http\Controllers\Api\CommentController;
use App\Http\Controllers\Api\ReactionController;
use App\Http\Controllers\Api\ShareController;
use App\Models\Category;
use App\Models\Coursetitle;
use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\VideoReactionController;
use App\Http\Controllers\CommentReactionController;
use App\Http\Controllers\Api\ReplyController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProfileVisibilityController;
use App\Http\Controllers\LiveClassController;
use App\Http\Controllers\StudentFriendController;
use App\Http\Controllers\AdminFriendController;
use App\Http\Controllers\ChatController;
use App\Http\Controllers\ChatBlockController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\StudentNotificationController;
use App\Http\Controllers\AdminNotificationController;
use App\Http\Controllers\ChatReportController;
use App\Http\Controllers\AssignmentController;
use App\Http\Controllers\AssignmentResultController;
use App\Http\Controllers\ExamController;
use App\Http\Controllers\ExamResultController;
use App\Http\Controllers\UserBadgeController;
use App\Http\Controllers\AnalyticsController;
use App\Http\Controllers\BlockController;
use App\Http\Controllers\PostController;
use App\Http\Controllers\PostReactionController;
use App\Http\Controllers\PostCommentController;
use App\Http\Controllers\PostReportController;
use App\Http\Controllers\CommentReportController;
use App\Http\Controllers\PostStreamController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\WishlistController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\GroupController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\ThemeController;
use App\Http\Controllers\TwoStepController;
use App\Http\Controllers\Api\PasskeyController;
use App\Http\Controllers\Api\BiodataController;
use App\Http\Controllers\EncryptionController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\MeetingController;
use App\Http\Controllers\CommunityPollController;
use App\Http\Controllers\ProposalController;
use App\Http\Controllers\TeacherRequestController;
use App\Http\Controllers\JobProfileController;
use App\Http\Controllers\JobProfileApprovalController;
use App\Http\Controllers\JobCategoryController;
use App\Http\Controllers\SupportController;
use App\Http\Controllers\JobApplicationController;
use App\Http\Controllers\JobController;
use App\Http\Controllers\AdvertisementController;
use App\Http\Controllers\JobPostController;
use App\Http\Controllers\ProductVisibilityController;
use App\Http\Controllers\ReelController;
use App\Http\Controllers\LiveVideoController;
use App\Http\Controllers\LiveKitWebhookController;
use App\Http\Controllers\TranslationController;
use App\Http\Controllers\UserUpgradeController;
use App\Http\Controllers\ProfileUpgradeController;
use App\Http\Controllers\UpgradeQuestionController;
use App\Http\Controllers\AuthorController;
use App\Http\Controllers\UserFollowerController;

Route::middleware('auth:sanctum')->group(function () {
// save-progress
    Route::middleware('auth:sanctum')->post(
    '/author/generate-public-link',
    [AuthorController::class, 'generatePublicLink']
);
    Route::post('/author/profile', [
        AuthorController::class,
        'saveProfile'
    ]);

    Route::put('/author/profile', [
        AuthorController::class,
        'saveProfile'
    ]);

    // Purchase content
    Route::post('/author/purchase-content', [
        AuthorController::class,
        'createPurchaseContent'
    ]);

    Route::get('/author/purchase-content', [
        AuthorController::class,
        'myPurchaseContents'
    ]);

    Route::delete('/author/purchase-content/{id}', [
        AuthorController::class,
        'deletePurchaseContent'
    ]);

    Route::get('/author/profile', [
        AuthorController::class,
        'myProfile'
    ]);
});

Route::get('/authors/{username}', [
    AuthorController::class,
    'publicProfile'
]);

// user-status

Route::middleware('auth:sanctum')->group(function () {

    Route::get('/following/ids', [
        UserFollowerController::class,
        'followingIds'
    ]);

    Route::post('/users/{user}/follow', [
        UserFollowerController::class,
        'follow'
    ]);

    Route::delete('/users/{user}/follow', [
        UserFollowerController::class,
        'unfollow'
    ]);

});


Route::middleware('auth:sanctum')->group(function () {

    // Profile upgrade
    Route::get('/profile-upgrade', [
        ProfileUpgradeController::class,
        'index',
    ]);

    Route::post('/profile-upgrade', [
        ProfileUpgradeController::class,
        'save',
    ]);

     

    // Question Page
    Route::post('/upgrade-questions', [
        UpgradeQuestionController::class,
        'store',
    ]);

    Route::get('/my-question-page/questions', [
        UpgradeQuestionController::class,
        'index',
    ]);

    Route::post('/my-question-page/questions/{question}/approve', [
        UpgradeQuestionController::class,
        'approve',
    ]);

    Route::post('/my-question-page/questions/{question}/reject', [
        UpgradeQuestionController::class,
        'reject',
    ]);

    Route::get('/my-asked-questions', [
        UpgradeQuestionController::class,
        'myQuestions',
    ]);
});

 


// profile
Route::middleware('auth:sanctum')->post(
    '/products/{product}/view',
    [PostController::class, 'markProductViewed']
);
// reelCount
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/translate', [
        TranslationController::class,
        'translate'
    ]);
});


Route::post(
    '/livekit/webhook',
    LiveKitWebhookController::class
);


Route::post('/livekit/webhook', [LiveVideoController::class, 'webhook']);

Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/live/{post}/viewer-token',
        [LiveVideoController::class, 'viewerToken']
    );

});

Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/live/{post}/replay',
        [LiveVideoController::class, 'replay']
    );

});
 
 

Route::middleware('auth:sanctum')->group(function () {

    
    Route::post(
        '/live/start',
        [LiveVideoController::class, 'start']
    );

    Route::post(
        '/live/{post}/join',
        [LiveVideoController::class, 'join']
    );

    Route::patch(
    '/live/{post}/description',
    [LiveVideoController::class, 'updateDescription']
        );
            

    Route::post('/live/{post}/record', [
        LiveVideoController::class,
        'startRecording'
    ]);


    Route::post('/live/{post}/view', [LiveVideoController::class, 'view']);

    Route::post(
        '/live/{post}/end',
        [LiveVideoController::class, 'end']
    );

});

Route::middleware('auth:sanctum')->group(function () {

    Route::post(
        '/reels/from-community-messages',
        [ReelController::class, 'fromCommunityMessages']
    );



    

        Route::post(
        '/reels/from-messages',
        [ReelController::class, 'fromMessages']
    );



    Route::post(
        '/chats/{chatId}/share-reel',
        [ReelController::class, 'shareReel']
    );
    
    Route::delete('/reels/{reel}', [
        ReelController::class,
        'destroy'
    ]);

    Route::delete('/reels/{reel}/media/{media}', [
        ReelController::class,
        'destroyMedia'
    ]);

    Route::middleware('auth:sanctum')->post(
        '/reels/{reel}/view',
        [ReelController::class, 'markViewed']
    );

    Route::get(
        '/reels/{reel}/reactions',
        [ReelController::class, 'reactionUsers']
    );

    Route::get(
        '/reels/{reel}/views',
        [ReelController::class, 'viewUsers']
    );

    Route::get(
        '/reels',
        [ReelController::class, 'index']
    );
    Route::get(
        '/reels-get',
        [ReelController::class, 'reel']
    );

    Route::get(
        '/reels-get-reel',
        [ReelController::class, 'indexReel']
    );

    Route::get(
        '/reel/{reel}/next-reel',
        [ReelController::class, 'nextReel']
    );

    Route::get(
        '/reel/{reel}/previous-reel',
        [ReelController::class, 'previousReel']
    );

    Route::post(
        '/reset-reel-views',
        [ReelController::class, 'resetReelViews']
    );

    Route::post(
        '/reel/{reel}/view',
        [ReelController::class, 'viewedid']
    );

    Route::post(
        '/reels/{reel}/view',
        [ReelController::class, 'view']
    );

    Route::post(
        '/reels/{reel}/reaction',
        [ReelController::class, 'reaction']
    );

    Route::post(
        '/reels/{reel}/message',
        [ReelController::class, 'message']
    );

    Route::get('/reels', [
        ReelController::class,
        'index'
    ]);

    Route::post('/reels', [
        ReelController::class,
        'store'
    ]);
Route::get('/reels/my', [ReelController::class, 'myReels']);

});
// /teacher-request/
Route::middleware('auth:sanctum')->group(function () {


    Route::get(
        '/my-products/visibility',
        [
            ProductVisibilityController::class,
            'index'
        ]
    );


    Route::post(
        '/product/{id}/visibility',
        [
            ProductVisibilityController::class,
            'upgrade'
        ]
    );


    Route::delete(
        '/product/{id}/visibility',
        [
            ProductVisibilityController::class,
            'destroy'
        ]
    );

});

Route::middleware('auth:sanctum')->group(function(){

    Route::get(
        '/job-poster/applications',
        [
            JobApplicationController::class,
            'index'
        ]
    ); 


    Route::post(
        '/job-poster/applications/{application}/accept',
        [
            JobApplicationController::class,
            'accept'
        ]
    );


    Route::post(
        '/job-poster/applications/{application}/decline',
        [
            JobApplicationController::class,
            'decline'
        ]
    );


    Route::post(
        '/job-poster/applications/{application}/withdraw',
        [
            JobApplicationController::class,
            'withdraw'
        ]
        );


        Route::delete(
        '/job-applications/{application}/remove',
        [JobApplicationController::class, 'removeByPoster']
        );



            Route::get(
                '/my-posted-jobs',
                [JobPostController::class, 'myPostedJobs']
            );

            Route::delete(
                '/my-posted-jobs/{job}',
                [JobPostController::class, 'destroyMyPostedJob']
            );

        // Applicant removes application from My Applications
        Route::delete(
            '/my-applications/{application}/remove',
            [JobApplicationController::class, 'removeByApplicant']
        );


        Route::get(
            '/job-interviews/{token}',
            [
                JobApplicationController::class,
                'interview'
            ]
        );


    Route::post(
        '/jobs/{job}/apply',
        [JobApplicationController::class, 'store']
    );

    Route::get(
        '/jobs/{job}/application-status',
        [JobApplicationController::class, 'status']
    );

    Route::get(
        '/my-job-applications',
        [JobApplicationController::class, 'myApplications']
    );



    // Job Poster Applicants
    Route::get(
        '/jobs/{jobId}/applicants',
        [JobApplicationController::class,'jobApplicants']
    );



    // Applicant Profile
    Route::get(
        '/applications/{id}/applicant',
        [JobApplicationController::class,'showApplicant']
    );



    // Accept
    Route::put(
        '/applications/{id}/accept',
        [JobApplicationController::class,'accept']
    );



    // Reject
    Route::put(
        '/applications/{id}/reject',
        [JobApplicationController::class,'reject']
    );



    // Withdraw
    Route::put(
        '/applications/{id}/withdraw',
        [JobApplicationController::class,'withdraw']
    );


});

Route::middleware('auth:sanctum')->group(function(){


    Route::get('/job-skills',[JobPostController::class,'skill']);

    Route::get('/job-categories', [JobCategoryController::class, 'index']);

 
    Route::post('/jobs',
        [JobPostController::class,'store']
    );

    Route::get('/jobs',
        [JobPostController::class,'index']
    );

     Route::get(
        '/admin/jobs',
        [JobPostController::class,'pendingJobs']
    );

    Route::put(
        '/admin/jobs/{id}/approve',
        [JobPostController::class,'approve']
    );

    Route::put(
        '/admin/jobs/{id}/decline',
        [JobPostController::class,'decline']
    );

    Route::get('/jobs/{id}',
        [JobPostController::class,'show']
    );


    Route::delete('/jobs/{id}',
        [JobPostController::class,'destroy']
    );

});


// Public Jobs


Route::middleware("auth:sanctum")->group(function () {
Route::post(
"/advertisement/create",
[AdvertisementController::class, "store"]
);
 Route::get(
    '/admin/advertisement/pending',
    [AdvertisementController::class, 'pending']
    );

Route::get(
    '/advertisement/{id}',
    [AdvertisementController::class, 'show']
);

Route::post(
"/advertisement/approve/{id}",
[AdvertisementController::class, "approve"]
);
Route::post(
"/advertisement/decline/{id}",
[AdvertisementController::class, "decline"]
);


 Route::get(
        '/my-advertisements',
        [AdvertisementController::class, 'myAdvertisement']
    );

    Route::post(
        '/advertisement/unlock-visibility/{id}',
        [AdvertisementController::class, 'unlockVisibility']
    );

    Route::post(
        '/advertisement/{id}/visibility/renew',
        [AdvertisementController::class, 'renewVisibility']
    );

    Route::delete(
        '/advertisement/{id}/visibility',
        [AdvertisementController::class, 'deleteVisibility']
    );
});


Route::middleware('auth:sanctum')->group(function(){


Route::post(

'/jobs/{id}/apply',
[JobApplicationController::class,'apply']

);


Route::get(

'/jobs/{id}/applications',
[JobApplicationController::class,'applications']

);


Route::put(

'/applications/{id}/accept',
[JobApplicationController::class,'accept']

);


Route::put(

'/applications/{id}/reject',
[JobApplicationController::class,'reject']

);

    Route::get(
        '/job-applications/unread-count',
        [JobApplicationController::class, 'unreadCount']
    );

    Route::post(
        '/job-applications/mark-read',
        [JobApplicationController::class, 'markAsRead']
    );

});

Route::post(
    '/support/contact',
    [SupportController::class,'store']
);


Route::middleware('auth:sanctum')->group(function(){
 Route::get('/job-profile',[JobProfileController::class,'show']);
 Route::post('/job-profile',[JobProfileController::class,'store']);
 Route::put('/job-profile/{id}',[JobProfileController::class,'update']);
});


Route::middleware('auth:sanctum')->group(function () {

    Route::middleware('auth:sanctum')->get(
        '/student/accepted-teachers',
        [TeacherFormController::class, 'acceptedTeachers']
    );
    Route::get('/notifications/proposals', [TeacherRequestController::class, 'requestNotification']);
    Route::get('/student/proposals', [ProposalController::class, 'myProposals']);
    Route::get('/proposals/notifications', [ProposalController::class, 'proposalNotification']);
    Route::get('/student/proposals/{id}', [ProposalController::class, 'edit']);
    Route::put('/student/proposals/{id}', [ProposalController::class, 'update']);
    Route::delete('/student/proposals/{id}', [ProposalController::class, 'destroy']);
    Route::post(
        '/proposals',
        [ProposalController::class,'store']
    );

    Route::get(
        '/proposals-get',
        [ProposalController::class,'index']
    );
    
    Route::post(
        '/teacher-request/{proposal}',
        [TeacherRequestController::class,'send']
    );

    Route::post('/student/request/{requestId}/message', 
    [TeacherRequestController::class, 'messageRequest']);


    Route::middleware('auth:sanctum')->group(function () {

        Route::get(
            '/student/teacher-requests',
            [TeacherRequestController::class,'received']
        );

        Route::patch(
            '/teacher-request/{id}/accept',
            [TeacherRequestController::class,'accept']
        );

        Route::patch(
            '/teacher-request/{id}/decline',
            [TeacherRequestController::class,'decline']
        );

        Route::post(
            '/teacher-request/{id}/message',
            [TeacherRequestController::class,'message']
        );
    
        Route::delete(
            '/student/teacher-request/{id}',
            [TeacherRequestController::class, 'removeCancelledRequest']
        );

    });

     Route::get(
        '/teacher-request-history',
        [TeacherRequestController::class,'history']
    );

    Route::patch(
        '/teacher-request/{id}/cancel',
        [TeacherRequestController::class,'cancelRequest']
    );

    Route::delete(
        '/teacher-request/{id}',
        [TeacherRequestController::class,'deleteHistory']
    );
});
Route::middleware('auth:sanctum')->group(function () {

    Route::post(
        '/community/poll/create',
        [CommunityPollController::class,'create']
    );

     Route::post(
        '/community/poll/vote',
        [CommunityPollController::class, 'vote']
    );

    Route::get(
        '/community/poll/{poll}',
        [CommunityPollController::class, 'show']
    );

});

Route::middleware('auth:sanctum')->group(function () {

    Route::post(
    '/meeting/send',
    [MeetingController::class, 'sendMeetingInvite']
    );

    Route::post(
        '/meeting/create',
        [MeetingController::class, 'create']
    );

    Route::get(
        '/meeting/{roomId}',
        [MeetingController::class, 'show']
    );

});
///CommunityReport
Route::middleware('auth:sanctum')->group(function () {

    Route::get(
    '/community/report/view/{id}',
    [CommunityController::class, 'show']
    );

    Route::post(
    '/community/report',
    [CommunityController::class, 'store']
    );

    Route::get(
        '/community/report',
        [CommunityController::class, 'communityReport']
    );
    Route::delete(
    '/communities/{community}/clear',
    [
        CommunityController::class,
        'clearCommunity',
    ]
    );

    Route::post(
        '/communities/{community}/delete',
        [
            CommunityController::class,
            'deleteCommunity',
        ]
    );

    Route::get(
        '/communities/{community}/invite-link',
        [CommunityController::class, 'generateCommunityInviteLink']
    );

    Route::post(
        '/invite/communities/{token}',
        [CommunityController::class, 'joinCommunityByInvite']
    );

    Route::post(
        '/communities/{community}/admin-delete',
        [CommunityController::class, 'adminDeleteCommunity']
    );

    Route::post(
    '/communities/{community}/update',
    [
        CommunityController::class,
        'update',
    ]
    );

    Route::post(
    '/communities/{community}/add-member',
    [CommunityController::class, 'addMember',]
    );

    Route::post(
    '/communities/{community}/remove-member',
    [CommunityController::class, 'removeMember']
    );

    Route::get(
    '/communities/{community}/available-members',
    [CommunityController::class, 'availableMembers']
    );

    Route::get(
        '/communities/explore',
        [CommunityController::class, 'explore']
    );

    Route::post(
        '/communities/{community}/hide',
        [CommunityController::class, 'hideCommunity']
    );

    Route::post(
        '/communities/{community}/follow',
        [CommunityController::class, 'follow']
    );

    Route::post(
        '/communities/{id}/unfollow',
        [CommunityController::class, 'unfollow']
    );

    Route::post(
    '/communities/{community}/add-member',
    [CommunityController::class, 'addMember']
    );

    Route::post('/community/messages/forward', [
            CommunityController::class,
            'forward'
        ]);
    
    Route::post(
    '/communities/{community}/mark-read',
    [CommunityController::class, 'markAsRead']
    );

    Route::put(
    '/community/messages/pin',
    [CommunityController::class, 'pin']
    );
// post/{}
    Route::delete(
        '/community/messages/pin',
        [CommunityController::class, 'unpin']
    );

    Route::get(
    '/community/messages/download/{id}',
    [CommunityController::class, 'download']
    );

    Route::get(
    '/community/{id}/pending',
    [CommunityController::class,
    'pendingMessages']
    );
    
    Route::post(
    '/community/pending/send',
    [CommunityController::class, 'sendPending']
    );

    Route::post(
    '/community/messages/{id}/approve',
    [CommunityController::class, 'approve']
    );

    Route::post(
    '/community/messages/{id}/reject',
    [CommunityController::class, 'reject']
    );

    Route::post(
        '/communities/create',
        [CommunityController::class, 'create']
    );

    Route::get(
        '/communities',
        [CommunityController::class, 'index']
    );


    Route::get('/communities', [CommunityController::class, 'index']);
    Route::get('/community/{id}/messages', [CommunityController::class, 'messages']);

     Route::post(
        '/community/messages/send',
        [CommunityController::class, 'sendCommunityMessage']
    );

    Route::post(
        '/community/messages/react',
        [CommunityController::class, 'react']
    );

    // VOICE
    Route::post(
        '/community/messages/voice',
        [CommunityController::class, 'sendCommunityVoice']
    );

    // GET MESSAGES
    Route::get(
        '/community/{community}/messages',
        [CommunityController::class, 'messages']
    );

});


Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/communities',
        [CommunityController::class, 'index']
    );

    Route::get(
        '/community/{id}/messages',
        [CommunityController::class, 'messages']
    );

    Route::post(
        '/community/send',
        [CommunityController::class, 'sendCommunityFile']
    );
});
// /clear
Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/chats/{chat}/encryption',
        [ChatController::class, 'getEncryption']
    );

    Route::get('/chat/profile/{user}', [ChatController::class, 'getPrivateChatId']);
    Route::get('/chat/user/{user}', [ChatController::class, 'getPrivateChat']);

    Route::get('/create-chat/user/{user}', [
        ChatController::class,
        'getOrCreateChat'
    ]);
    Route::post(
        '/chats/{chat}/auto-verify',
        [ChatController::class, 'autoVerify']
    );

});

Route::middleware('auth:sanctum')->group(function () {

    Route::post('/save-public-key', [
        EncryptionController::class,
        'savePublicKey'
    ]);

    Route::post('/chats/{chat}/generate-key', [
        EncryptionController::class,
        'generateChatKey'
    ]);
});

Route::middleware('auth:sanctum')->group(function () {

    Route::get('/biodata/me', [BiodataController::class, 'me']);
    Route::get('/biodata/{id}', [BiodataController::class, 'show']);

    Route::post('/biodata', [BiodataController::class, 'store']);
    Route::put('/biodata', [BiodataController::class, 'update']);

    Route::post('/biodata/education', [BiodataController::class, 'addEducation']);
    Route::post('/biodata/career', [BiodataController::class, 'addCareer']);
});


Route::middleware('auth:sanctum')->group(function () {


    Route::post('/passkeys/login/options', [
        PasskeyController::class,
        'generateLoginOptions'
    ]);

    Route::post('/passkeys/login/verify', [
        PasskeyController::class,
        'verifyLogin'
    ]);

    Route::get('/passkeys', [PasskeyController::class, 'status']);

    Route::post('/passkeys', [PasskeyController::class, 'store']);

    Route::delete('/passkeys/{id}', [PasskeyController::class, 'destroy']);
});





Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/theme',
        [ThemeController::class, 'getTheme']
    );

    Route::post(
        '/theme/update',
        [ThemeController::class, 'updateTheme']
    );
});


Route::middleware('auth:sanctum')
    ->group(function () {

    Route::get(
        '/accounts',
        [AuthController::class, 'accounts']
    );

    Route::get(
        '/switch-account/{id}',
        [AuthController::class, 'switchAccount']
    );

    Route::delete(
        '/remove-account/{id}',
        [AuthController::class, 'removeAccount']
    );
});

Route::middleware('auth:sanctum')->group(function () {

    Route::get(
        '/two-step',
        [TwoStepController::class, 'status']
    );

    Route::post(
        '/two-step/setup',
        [TwoStepController::class, 'setup']
    );

    Route::post(
        '/two-step/change',
        [TwoStepController::class, 'change']
    );

    Route::delete(
        '/two-step/remove',
        [TwoStepController::class, 'remove']
    );

  
});
  Route::post(
    '/verify-two-step',
    [TwoStepController::class, 'verify']
);
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/chat/{chatId}/disappearing', [ChatController::class, 'setDisappearing']);

// Product /api/messages/mark-seen orders delete-account teacher/save
    Route::get('/products',[ProductController::class,'index']);
    Route::get('/products/{id}',[ProductController::class,'show']);
    Route::middleware('auth:sanctum')->post('/products', [ProductController::class, 'store']);
    Route::post('/products/by-ids',[ProductController::class,'productsByIds']);

    Route::get('/my-products', [ProductController::class, 'myProducts']);
    Route::put('/my-product/{id}', [ProductController::class, 'update']);
    Route::delete('/my-product/{id}', [ProductController::class, 'destroy']);


    Route::get('/products/{id}/reviews', [ReviewController::class, 'index']);
    Route::post('/products/{id}/reviews', [ReviewController::class, 'store']);

    // routes/api.php
    Route::get('/product-search', [ProductController::class, 'searchProduct']);

    Route::get(
        '/my-product-reviews',
        [ReviewController::class, 'myProductReviews']
    );
});

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/cart', [CartController::class, 'getCart']);
        Route::post('/cart', [CartController::class, 'addToCart']);
        Route::put('/cart/{id}', [CartController::class, 'updateCart']);
        Route::delete('/cart/{id}', [CartController::class, 'deleteCart']);
    });
    

    // Wishlist Routes
    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/wishlist', [WishlistController::class, 'index']); // Fetch wishlist
        Route::post('/wishlist', [WishlistController::class, 'store']); // Add to wishlist
        Route::put('/wishlist/{id}', [WishlistController::class, 'update']); // Update quantity
        Route::delete('/wishlist/{id}', [WishlistController::class, 'destroy']); // Remove item
        Route::post('/wishlist/move-to-cart/{id}', [WishlistController::class, 'moveToCart']); // Move to cart
    });

    Route::middleware('auth:sanctum')->get('/user', fn() => auth()->user());


    Route::middleware('auth:sanctum')->group(function () {
    Route::post('/order/create', [OrderController::class, 'create']);
    Route::post('/chat/create', [OrderController::class, 'createChat']);
    Route::get('/orders', [OrderController::class, 'index']);
    Route::delete('/orders/{id}', [OrderController::class, 'destroy']);
    Route::post('/order/cancel/{id}', [OrderController::class, 'cancel']);

    Route::get('/orders/count', [OrderController::class, 'count']);
    Route::post('/orders/seen', [OrderController::class, 'markAsSeen']);
     
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/product/drafts/{userId}', [OrderController::class, 'getDrafts']);
        Route::post(
        '/product/save-draft',
        [OrderController::class, 'saveDraft']
        );

        Route::get(
            '/product/drafts',
            [OrderController::class, 'getDrafts']
        );
        Route::delete('/product/draft/{id}', [OrderController::class, 'deleteDraft']);
        Route::get('/saved-products/count/{userId}', function ($userId) {
            $count = DB::table('saved_products')
                ->where('user_id', $userId)
                ->where('status', 'draft')
                ->count();

            return response()->json(['count' => $count]);
        });

        Route::post('/saved-products/count/{userId}/clear', function ($userId) {

                DB::table('saved_products')
                    ->where('user_id', $userId)
                    ->where('status', 'draft')
                    ->update([
                        'status' => 'saved',
                    ]);

                return response()->json([
                    'success' => true,
                    'count' => 0,
                ]);
            });

        
    });



    // chat/report/
    Route::get('/comment/report/{commentId}', [CommentReportController::class, 'getCommentReport']);
    Route::get('/post/report/{postId}', [PostReportController::class, 'getPostReport']);
    Route::get('/chat/report/{chatId}', [ChatReportController::class, 'getChatReport']);

    //Notification
    Route::middleware('auth:sanctum')->get('/page-notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/requests/seen', [NotificationController::class, 'markRequestsAsSeen']);
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/notifications/read/{id}', [NotificationController::class, 'markAsReadNotification']);
    });

    Route::get('/teacher/reviews/notifications', [TeacherFormController::class, 'reviewNotification']);

    // proposalNotification
    Route::get('/video/stream/{video}', [PostStreamController::class, 'stream']);


// /teacher-request/
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/public-videos', [PostController::class, 'videoIndex']);
    Route::get('/posts/{post}', [PostController::class, 'showLive']);
    Route::post('/posts', [PostController::class, 'store']);
    Route::get('/posts-get', [PostController::class, 'index']);
    Route::get('/posts-get-video', [PostController::class, 'indexVideo']);
    Route::get('/post/{post}/next-video', [
    PostController::class,
    'nextVideo'
    ]);
// /posts-get
        Route::get('/post/{post}/previous-video', [
            PostController::class,
            'previousVideo'
        ]);

        Route::post('/reset-video-views', [
            PostController::class,
            'resetVideoViews'
        ]);
    Route::get('/posts/{post}', [PostController::class, 'show']);
    Route::post('/post/{post}/view', [PostController::class, 'viewid']);

    //resetVideoViews
    Route::post('/post/{id}/reaction', [PostReactionController::class, 'store']);
    Route::delete('/post/{id}/reaction', [PostReactionController::class, 'destroy']);
    Route::get('/post/{id}/reactions', [PostReactionController::class, 'index']);
    Route::post('/posts/{post}/hide', [PostController::class, 'hide'])->middleware('auth:sanctum');
    Route::get('/download/video/{post}', [PostController::class, 'downloadVideo']);
    Route::get('/download/video/{media}', [PostController::class, 'downloadReel']);
    Route::get('/download/image/{media}', [PostController::class, 'downloadImage']);
    Route::post('/posts/{post}/view', [PostController::class, 'view']);



    // Comment library  /chat/user/
    Route::get('/posts/{post}/comments', [PostCommentController::class, 'index']);
    Route::post('/posts/{post}/comments', [PostCommentController::class, 'store']);
    Route::get('/comments/{comment}/reactions', [PostCommentController::class, 'reactions']);
    Route::post('/comments/{comment}/reaction', [PostCommentController::class, 'toggleReaction']);
    Route::put('/posts/{comment}/comment', [PostCommentController::class, 'update']);
    Route::delete('/posts/{comment}/comment', [PostCommentController::class, 'destroy']);
    

    // Library
    Route::middleware('auth:sanctum')->get('/post/library', [PostController::class, 'library']);
    Route::middleware('auth:sanctum')->delete('/post/library/{post}', [PostController::class, 'removeFromLibrary']);
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/post/{post}/save-to-library', [PostController::class, 'save']);
    });

    //Report  badge
    Route::post('/posts/report', [PostReportController::class, 'store']);
    Route::get('/posts/reports', [PostReportController::class, 'index']);

    Route::post('/comment/report', [CommentReportController::class, 'store']);
    Route::get('/comment/reports', [CommentReportController::class, 'index']);

    // Share and View
    
    Route::post('/posts/{id}/repost', [PostController::class, 'repost']);
    Route::post('/post/{post}/share', [PostController::class, 'share']);
    Route::post('/chats/{chatId}/messages', [PostController::class, 'sharePost'])
    ->middleware('auth:sanctum');

    Route::post('/posts/{id}/view', [PostController::class, 'addView']);
    Route::delete('/posts/{id}/undo-repost', [PostController::class, 'undoRepost']);

    // Search
    Route::get('/search-users', [PostController::class, 'Search']);
    Route::delete('/search-users', [LoginController::class, 'deleteAccount']);



    // teacher-single

    Route::get('/posts-single', [PostController::class, 'myPosts']);
    Route::get('/users/{id}/posts-single', [PostController::class, 'userPosts']);
    Route::delete('/posts-single/{post}', [PostController::class, 'destroy'])->middleware('auth:sanctum');
    Route::put('/posts-single/{post}', [PostController::class, 'update'])->middleware('auth:sanctum');
    Route::delete('/image/media/{id}', [PostController::class, 'destroyImage']);

    Route::get('/post/{post}/next-video', [
    PostController::class,
    'nextVideo'
    ]);
//replies
        Route::get('/post/{post}/previous-video', [
            PostController::class,
            'previousVideo'
        ]);

        Route::post('/reset-video-views', [
            PostController::class,
            'resetVideoViews'
        ]);

        Route::middleware('auth:sanctum')->post(
                '/feed/reels/{postId}/view',
                [PostController::class, 'markFeedReel']
            );

    //  count
    Route::get('/post-count', [NotificationController::class, 'postCount']);
    Route::get('/reel-count', [NotificationController::class, 'reelCount']);
    Route::post('/clear-home-posts', [NotificationController::class, 'clearHomePosts']);
    Route::post('/clear-video-posts', [NotificationController::class, 'clearVideoPosts']);
    Route::post('/clear-video-reels', [NotificationController::class, 'clearVideoReels']);

    Route::post('/messages/clear-unread', [NotificationController::class, 'clearUnreadMessages']);
    Route::middleware('auth:sanctum')->group(function () {
    Route::get('/messages/unread-count', [NotificationController::class, 'unreadMessageSendersCount']);
    });

    Route::post('/unread-notifications-clear', [NotificationController::class, 'markNotificationsAsRead']);
    Route::middleware('auth:sanctum')->group(function () {
    Route::get('/unread-notifications-count', [NotificationController::class, 'unreadNotificationsCount']);
    });
    
    });
    



    Route::middleware('auth:sanctum')->group(function () {
    Route::get('/student-friend/relation/{profileId}', [StudentFriendController::class, 'relation']);
    Route::get('/student/profile/{id}', [StudentFriendController::class, 'show']);
    Route::get('/student/profile/accepted/{id}', [StudentFriendController::class, 'showAccepted']);
    Route::get('/student/me', [StudentFriendController::class, 'acceptedIndex']);
    Route::get('/student-friend', [StudentFriendController::class, 'studentsToAdd']);
    Route::post('/student-friend/request', [StudentFriendController::class, 'sendRequest']);
    Route::get('/student-friend/my-requests', [StudentFriendController::class, 'myRequests']);
    Route::get('/student-friend/all-requests', [StudentFriendController::class, 'allRequests']);
    Route::post('/student-friend/respond/{id}', [StudentFriendController::class, 'respond']);
    Route::get('/friend-notifications/requests', [StudentNotificationController::class, 'requestCount']);
    Route::post('/student-request/hide/{hiddenUserId}', [StudentFriendController::class, 'hideUser']);



  
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/analytics/students', [AnalyticsController::class, 'studentAnalytics']); 
    Route::get('/analytics/accuracy', [AnalyticsController::class, 'accuracy']); 
    Route::get('/analytics/performance', [AnalyticsController::class, 'performanceSplit']);
    Route::get('/analytics/accuracyId', [AnalyticsController::class, 'accuracyId']); 
    Route::get('/analytics/performanceId', [AnalyticsController::class, 'performanceSplitId']);
});


Route::middleware('auth:sanctum')->group(function () {
    Route::get('/admin-friend/relation/{profileId}', [AdminFriendController::class, 'relation']);
    Route::get('/admin/profile/{id}', [AdminFriendController::class, 'show']);
    Route::get('/admin/profile/accepted/{id}', [AdminFriendController::class, 'showAccepted']);
    Route::get('/admin/me', [AdminFriendController::class, 'showAcceptedIndex']);
    Route::get('/admin-friend', [AdminFriendController::class, 'adminsToAdd']);
    Route::post('/admin-friend/request', [AdminFriendController::class, 'sendRequest']);
    Route::get('/admin-friend/my-requests', [AdminFriendController::class, 'myRequests']);
    Route::get('/admin-friend/all-requests', [AdminFriendController::class, 'allRequests']);
    Route::post('/admin-friend/respond/{id}', [AdminFriendController::class, 'respond']);
    Route::get('/friend-notification/requests', [AdminNotificationController::class, 'requestCount']);
    Route::post('/admin-request/hide/{hiddenUserId}', [AdminFriendController::class, 'hideUser']);

  
});

//user-status

Route::middleware('auth:sanctum')->get(
    '/user/badges',
    [UserBadgeController::class, 'badges']
);



Route::middleware('auth:sanctum')->group(function () {

    // 🔹 Assignments
    Route::get('/assignments', [AssignmentController::class, 'index']);
    Route::post('/assignments', [AssignmentController::class, 'store']);
    Route::get('/assignments/{id}', [AssignmentController::class, 'show']);
    Route::middleware('auth:sanctum')->group(function () {
    Route::get('/teacher/assignments/{id}', [AssignmentController::class, 'preview']);
    Route::post('/assignments/{id}/block', [AssignmentController::class, 'block']);
    Route::post('/assignments/{id}/unblock', [AssignmentController::class, 'unblock']);});
    Route::get('/notifications/unread-count', [AssignmentController::class, 'unreadCount']);
    Route::get('/assignments/{id}/analytics', [AssignmentController::class, 'analytics']);
    Route::middleware('auth:sanctum')->post('/assignments/save-progress',[AssignmentController::class, 'saveProgress']);
    Route::post('/student/assignment/{token}/submit',[AssignmentController::class, 'submitByToken']);
    Route::post('/student/assignments/{token}/start',[AssignmentController::class, 'begin']);
    Route::post('/student/assignments/{token}/restart',[AssignmentController::class, 'restart']);
    Route::get('/student/assignments/{token}/resume',[AssignmentController::class, 'resume']);
    Route::get('/student/assignments/{token}', [AssignmentController::class, 'start']);
    Route::get('/student/library', [AssignmentController::class, 'library']);
    Route::post('/student/assignments/reschedule',[AssignmentController::class, 'reschedule'])->middleware('auth:sanctum');
});

Route::middleware('auth:sanctum')->group(function () {
    // Results
    Route::get('/assignment-results', [AssignmentResultController::class, 'index']);
    Route::get('/assignment-results/{result}', [AssignmentResultController::class, 'show']);
    Route::delete('/assignment-results/{assignment}', [AssignmentResultController::class, 'destroy']);
});



// Exam  allTeacher

Route::middleware('auth:sanctum')->group(function () {

    // 🔹 Assignments
    Route::get('/exams', [ExamController::class, 'index']);
    Route::post('/exams', [ExamController::class, 'store']);
    Route::get('/exams/{id}', [ExamController::class, 'show']);
    Route::middleware('auth:sanctum')->group(function () {
    Route::get('/teacher/exams/{id}', [ExamController::class, 'preview']);
    Route::post('/exams/{id}/block', [ExamController::class, 'block']);
    Route::post('/exams/{id}/unblock', [ExamController::class, 'unblock']);
});
    Route::get('/notifications/unread-count', [ExamController::class, 'unreadCount']);
    Route::get('/exams/{id}/analytics', [ExamController::class, 'analytics']);
    Route::middleware('auth:sanctum')->post('/exams/save-progress',[ExamController::class, 'saveProgress']);
    Route::post('/student/exam/{token}/submit',[ExamController::class, 'submitByToken']);
    Route::post('/student/exams/{token}/start',[ExamController::class, 'begin']);
    Route::post('/student/exams/{token}/restart',[ExamController::class, 'restart']);
    Route::get('/student/exams/{token}/resume',[ExamController::class, 'resume']);
    Route::get('/student/exams/{token}', [ExamController::class, 'start']);
    Route::get('/student/library/exam', [ExamController::class, 'library']);
    Route::post('/student/exams/reschedule',[ExamController::class, 'reschedule'])->middleware('auth:sanctum');
});

Route::middleware('auth:sanctum')->group(function () {
    // Results
    Route::get('/exam-results', [ExamResultController::class, 'index']);
    Route::get('/exam-results/{result}', [ExamResultController::class, 'show']);
    Route::delete('/exam-results/{result}', [ExamResultController::class, 'destroy']);
});




///messages/unread-count admin/me

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/notifications/requests', [NotificationController::class, 'requestCount']);
    Route::get('/notifications/messages', [NotificationController::class, 'messageCount']);
    Route::post('/friend-request-clear', [NotificationController::class, 'clearFriendRequests']);
    Route::post('/chats/{chat}/seen', [NotificationController::class, 'markAsRead']);
    Route::get('/friend-request-count', [NotificationController::class,'friendRequestCount']);
    Route::delete(
  '/live-class/request/{id}/clear-teacher',
    [LiveClassController::class, 'clearByTeacher']
    );

Route::delete(
  '/live-class/request/{id}/clear-student',
  [LiveClassController::class, 'clearRequestByStudent']
);

Route::middleware('auth:sanctum')->get('/live-class/teacher-requests-summary', [LiveClassController::class, 'requestsSummary']);

});

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/live-class/request', [LiveClassController::class, 'sendRequest']);
    Route::post('/student/watch-ad', [LiveClassController::class, 'watchAd']);
    Route::get('/live-class/my-requests', [LiveClassController::class, 'myRequests']);
    Route::get('/live-class/all-requests', [LiveClassController::class, 'allRequests']);
    Route::post('/live-class/respond/{id}', [LiveClassController::class, 'respond']);
  
});

// reels
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/chats/{chat}/block', [ChatBlockController::class, 'block']);
    Route::delete('/chats/{chat}/unblock', [ChatBlockController::class, 'unblock']);
});


// request react
Route::middleware('auth:sanctum')->group(function () {


Route::get('/download-file', function (Request $request) {

    $file = $request->query('file');

    if (!$file) {
        return response()->json(['message' => 'file is required'], 400);
    }

    $file = basename($file); // security chat/create

    $path = storage_path('app/public/chat_files/' . $file);

    if (!file_exists($path)) {
        return response()->json(['message' => 'File not found'], 404);
    }

    return response()->download($path);
});

    Route::get('/video/stream/{file}', function ($file) {

    $path = storage_path("app/public/chat_files/$file");

    if (!file_exists($path)) {
        abort(404);
    }

    return response()->file($path, [
        'Content-Type' => 'video/mp4',
        'Accept-Ranges' => 'bytes',
    ]);
    });


    Route::middleware('auth:sanctum')->group(function () {
       
        Route::middleware('auth:sanctum')->post(
            '/chats/{chat}/disappearing',
            [ChatController::class, 'updateDisappearing']
        );
        Route::get('/invite/group/{token}', function () {
            return redirect(config('app.frontend_url') . request()->getRequestUri());
        });
        Route::post('/groups/{chat}/exit', [GroupController::class, 'exitGroup']);
        Route::get('/groups/{chat}/pending-count', [GroupController::class, 'pendingCount']);
        Route::get('/groups/{chat}/pending-members', [GroupController::class, 'pendingMembers']);
        Route::post('/groups/{chat}/approve-member', [GroupController::class, 'approveMember']);
        Route::post('/groups/{chat}/reject-member', [GroupController::class, 'rejectMember']);
        Route::post('/groups/{chat}/add-member', [GroupController::class, 'addMember']);
        Route::post('/groups/{chat}/toggle-admin', [GroupController::class, 'toggleAdmin']);
        Route::delete('/groups/{chat}/members/{user}', [GroupController::class, 'removeMember']);
        Route::post('/groups/{chat}/update', [GroupController::class, 'updateGroup']);
        Route::post('/groups/{chat}/remove-member', [GroupController::class, 'removeMember']);
        Route::get('/groups/{chat}/invite-link', [GroupController::class, 'generateInviteLink']);
        Route::post('/invite/group/{token}', [GroupController::class, 'joinByInvite']);
        Route::get('/groups', [GroupController::class, 'getGroups']);
        Route::middleware('auth:sanctum')->post('/groups/{chat}/delete',[GroupController::class, 'deleteGroup']);


        Route::middleware('auth:sanctum')->post('/chats/{chat}/delete',[ChatController::class, 'deleteChat']);
        Route::post('/messages/forward', [ChatController::class, 'forward']);

    });
    Route::post('/chats/{chat}/read', [ChatController::class, 'markAsReadChat']);

    Route::put('/messages/pin', [ChatController::class, 'pin']);
    Route::post('/groups', [GroupController::class, 'createGroup']);
    Route::delete('/messages/pin', [ChatController::class, 'unpin']);

    Route::post('/messages/{id}/read', [ChatController::class, 'markAsRead']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/messages/download/{type}/{messageId}', [ChatController::class, 'download']);
    });
    Route::get('/chats', [ChatController::class,'index']);
    Route::get('/chats/{chat}/messages', [ChatController::class,'messages']);
    Route::get('/messages', [ChatController::class, 'oldMessage']);
    Route::post('/messages', [ChatController::class,'send']);
    Route::put('/messages/{message}', [ChatController::class,'edit']);
    Route::delete('/messages/{message}', [ChatController::class,'delete']);
    Route::post('/messages/voice', [ChatController::class, 'sendVoice']);
    Route::post('/messages/{message}/seen', [ChatController::class, 'markSeen']);
    Route::post('/messages/typing', [ChatController::class, 'typing']);
    Route::post('/chat/report', [ChatReportController::class, 'store']);
    Route::get('/chat/report/', [ChatReportController::class, 'chatReport']);
    Route::delete('/messages/{message}', [ChatController::class, 'destroy']);
    Route::delete('/messages/{message}/forward', [ChatController::class, 'forward']);
    Route::post('/messages/forward-multiple', [ChatController::class, 'forwardMultiple']);
    Route::post('/messages/react', [ChatController::class, 'toggle']);
    Route::put('/messages/{message}', [ChatController::class, 'edit']);
    Route::get('/users', [UserController::class, 'index']);
    Route::post('/block', [BlockController::class, 'block']);
    Route::post('/unblock', [BlockController::class, 'unblock']);
    Route::get('/chat/is-blocked/{userId}', [ChatController::class, 'isBlocked']);
    Route::delete('/chats/{chat}/clear', [ChatController::class, 'clearChat']);
    Route::get('/messages/mark-as-read', [ChatController::class, 'markAsReadMessage']);


});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/users/{user}/online-status', [UserController::class, 'onlineStatus']);
    Route::post('/users/online-status-bulk', [UserController::class, 'onlineStatusBulk']);
});

// /chat/report OrderController
Route::middleware('auth:sanctum')->get('/users/{user}/status', function (\App\Models\User $user) {
    return response()->json([
        'online' => $user->isOnline(),
        'last_seen_at' => $user->last_seen_at,
    ]);
});





Route::middleware('auth:sanctum')->group(function () {

    // Own profile
    Route::get('/profile', [ProfileController::class, 'show']);
    Route::put('/profile', [ProfileController::class, 'update']);
    Route::put('/profile/visibility', [ProfileController::class, 'updateVisibility']);

    // View another user's profile
    Route::get('/profile/{id}', [ProfileController::class, 'show']);
});

Route::middleware('auth:sanctum')->get('/user/videos/count', [VideoController::class, 'userVideoCount']);


Route::middleware('auth:sanctum')->group(function () {
    Route::post('/reports', [ReportController::class, 'store']);
    Route::get('/reports', [ReportController::class, 'index']);
});


Route::middleware('auth:sanctum')->group(function () {
Route::post('/replies/{reply}/react', [ReplyController::class, 'react']);
});

Route::middleware('auth:sanctum')->get('/me', function (Request $request) {
    return $request->user();
});

Route::middleware('auth:sanctum')->delete('/videos/{id}', [VideoController::class, 'destroy']);

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/videos/{id}/reaction', [VideoReactionController::class, 'store']);
    Route::delete('/videos/{id}/reaction', [VideoReactionController::class, 'destroy']);
});
Route::get('/videos/{id}/reactions', [VideoReactionController::class, 'index']); // public

Route::get('/admin', [AdminController::class, 'show']);


Route::get('/categories', function () {
    // Fetch all parent categories (parent_id = null) with their children
    $categories = Category::with('children')->whereNull('parent_id')->get();

    // Ensure children is always an array
    $categories = $categories->map(function ($cat) {
        return [
            'id' => $cat->id,
            'name' => $cat->name,
            'slug' => $cat->slug,
            'children' => $cat->children->map(function ($child) {
                return [
                    'id' => $child->id,
                    'name' => $child->name,
                    'slug' => $child->slug,
                ];
            })->toArray(), // Always an array
        ];
    });

    return response()->json($categories);
});

Route::get('/coursetitles', function () {
    return Coursetitle::all();
});


Route::middleware('auth:sanctum')->group(function(){
    Route::get('/videos', [VideoController::class,'index']);
    Route::post('/videos', [VideoController::class,'store']);
    Route::get('/videos/{video}', [VideoController::class,'show']);
    Route::put('/videos/{video}', [VideoController::class,'update']);
    Route::delete('/videos/{video}', [VideoController::class,'destroy']);
   // routes/api.php 

// Library
Route::middleware('auth:sanctum')->get('/library', [VideoController::class, 'savedVideos']);
Route::middleware('auth:sanctum')->delete('/library/{video}', [VideoController::class, 'removeFromLibrary']);
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/videos/{video}/save-to-library', [VideoController::class, 'saveToLibrary']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/downloaded-videos', [VideoController::class, 'downloadedVideos']);
    Route::get('/download-video/{id}', [VideoController::class, 'download']);

});
// Reports
Route::middleware('auth:sanctum')->get('/admin/reports', [VideoController::class, 'reportedVideos']);


    Route::get('/videos/{video}/comments', [CommentController::class, 'index']);
    Route::post('/videos/{video}/comments', [CommentController::class, 'store']);

    Route::put('/comments/{comment}', [CommentController::class,'update']);
    Route::delete('/comments/{comment}', [CommentController::class,'destroy']);
    

    Route::post('/videos/{video}/share', [ShareController::class,'share']);
});





Route::post('/check', [RegisterController::class, 'checkBeforeNext']);


Route::post('/check-email', function (Illuminate\Http\Request $request) {
    $exists = \App\Models\User::where('email', $request->email)->exists();

    return response()->json(['exists' => $exists]);
});


Route::post('/check-phone', function (Illuminate\Http\Request $request) {

    $exists = \App\Models\User::where('phone', $request->phone)
        ->where('phone_country_code', $request->phone_country_code)
        ->exists();

    return response()->json([
        'exists' => $exists
    ]);
});


Route::middleware('auth:sanctum')->get('/user', function (Request $request) {
    return $request->user();
});
Route::middleware('auth:sanctum')->get('/user-status', function (Request $request) {

    $user = $request->user()->load('upgrade');

    return response()->json([
        'status' => 'logged_in',
        'user' => $user,
        'user_upgrade' => $user->upgrade,
        'admin_choice' => $user->admin_choice,
        'teacher_profile_completed' => $user->teacher_profile_completed,
        'is_upgraded' => $user->isUpgraded(),
        'can_be_tagged' => $user->canBeTagged(),
    ]);
});


Route::post('/forgot-password', [ForgotPasswordController::class, 'sendResetLink']);
Route::post('/reset-password', [ResetPasswordController::class, 'resetPassword']);

// routes/api.php
Route::middleware('auth:sanctum')->get('/dashboard/notifications', [DashboardController::class, 'notifications']);

Route::middleware('auth:sanctum')->group(function () {

    Route::get('/student/dashboard', function () {
        return response()->json(['message' => 'Student dashboard']);
    })->name('student.dashboard');

    Route::post('/admin/choose-choice', [AdminChoiceController::class, 'store'])
        ->name('admin.choose_choice');

        Route::middleware([
        EnsureTeacherChoice::class
    ])->group(function () {

        Route::put('/teacher-form', [TeacherFormController::class, 'update']);

       Route::middleware('auth:sanctum')->post(
                '/admin/teacher/save',
                [TeacherFormController::class, 'store']
            );

        
    });
// /live-class/respond
    Route::get('/teacher/reviews/{teacher_id}', [TeacherFormController::class, 'teacherReviews']);
    Route::middleware('auth:sanctum')->get(
    '/teacher/reviews',
    [TeacherFormController::class, 'teacherReviewHome']
);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/teacher/review', [TeacherFormController::class, 'submitReview']);
    });

    Route::get('/teacher', [TeacherFormController::class, 'allTeachers'])
        ->middleware('auth:sanctum');
        Route::get('/teacher-single', [TeacherFormController::class, 'singleTeachers'])
        ->middleware('auth:sanctum');
    Route::get('/teacher-single/{id}', [TeacherFormController::class, 'myTeacherProfile'])
    ->middleware('auth:sanctum');

    Route::get('/admin/dashboard', function () {
        return response()->json(['message' => 'Admin dashboard']);
    })->name('admin.dashboard');
});

Route::post('/send-otp', [OtpController::class, 'sendOtp']);
Route::post('/verify-otp', [OtpController::class, 'verifyOtp']);

Route::post('/register', [RegisterController::class, 'register']);
Route::post('/notification-badge', [RegisterController::class, 'myNotifications']);
Route::post('/login', [LoginController::class, 'login']);
Route::middleware('auth:sanctum')->post('/logout', [LoginController::class, 'logout']);
Route::middleware('auth:sanctum')->delete('/delete-account', [LoginController::class, 'deleteAccount']);
