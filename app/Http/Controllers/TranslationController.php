<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TranslationController extends Controller
{
    public function translate(Request $request)
    {
        $validated = $request->validate([
            'text' => ['required', 'string', 'max:5000'],
            'source_language' => ['required', 'string', 'max:50'],
            'target_language' => ['nullable', 'string', 'max:50'],
        ]);

        try {
            $response = Http::timeout(120)
                ->post(
                    'https://python-translate.onrender.com/translate',
                    [
                        'text' => $validated['text'],
                        'source_language' => $validated['source_language'],
                        'target_language' => $validated['target_language'] ?? 'english',
                    ]
                );

            if (!$response->successful()) {
                Log::warning('Translation service returned an error', [
                    'status' => $response->status(),
                    'body' => $response->body(),
                ]);

                return response()->json([
                    'success' => false,
                    'message' => $response->json('detail')
                        ?? $response->json('message')
                        ?? 'Translation failed.',
                ], $response->status() === 422 ? 422 : 502);
            }

            return response()->json($response->json());

        } catch (\Throwable $e) {
            Log::error('Translation service request failed', [
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Translation service is temporarily unavailable.',
            ], 502);
        }
    }
}
