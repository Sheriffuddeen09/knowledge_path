<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class UserActivityUpdated implements ShouldBroadcastNow
{
    use Dispatchable, SerializesModels;

    public function __construct(
        public int $recipientId,
        public string $type,
        public int|string $entityId,
        public array $data = []
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('users.' . $this->recipientId),
        ];
    }

    public function broadcastAs(): string
    {
        return 'activity.updated';
    }

    public function broadcastWith(): array
    {
        return [
            'type' => $this->type,
            'entity_id' => $this->entityId,
            'data' => $this->data,
            'created_at' => now()->toISOString(),
        ];
    }
}
