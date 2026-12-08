<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class LiveReplayReady implements ShouldBroadcast
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public int $postId,
        public string $videoUrl
    ) {}

    public function broadcastOn(): array
    {
        return [
            new Channel('live.' . $this->postId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'live-replay-ready';
    }

    public function broadcastWith(): array
    {
        return [
            'post_id' => $this->postId,
            'video_url' => $this->videoUrl,
        ];
    }
}