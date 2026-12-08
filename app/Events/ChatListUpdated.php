<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ChatListUpdated implements ShouldBroadcast
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public int $user_id,
        public int $chat_id
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel(
                'users.' . $this->user_id
            ),
        ];
    }

    public function broadcastAs(): string
    {
        return 'ChatListUpdated';
    }

    public function broadcastWith(): array
    {
        return [
            'user_id' => $this->user_id,
            'chat_id' => $this->chat_id,
        ];
    }
}