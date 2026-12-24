<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Carbon\Carbon;

class NewsController extends Controller
{

    public function index()
    {
        $cached = Cache::get('cultural_news');
        if (is_array($cached) && count($cached) > 0) {
            return response()->json([
                'data' => $cached,
            ]);
        }

        $items = [];

        try {
            $response = Http::timeout(5)->get('https://news.google.com/rss/search', [
                'q'    => 'cultura OR "edital cultural" OR festival OR exposição',
                'hl'   => 'pt-BR',
                'gl'   => 'BR',
                'ceid' => 'BR:pt-419',
            ]);

            if ($response->successful()) {
                $previous = libxml_use_internal_errors(true);
                $xml = simplexml_load_string($response->body(), 'SimpleXMLElement', LIBXML_NOCDATA);
                libxml_clear_errors();
                libxml_use_internal_errors($previous);

                if ($xml && isset($xml->channel->item)) {
                    foreach ($xml->channel->item as $item) {
                        if (count($items) >= 3) {
                            break;
                        }

                        // O Google News costuma mandar "Título da matéria - Nome do Portal"
                        $source = trim((string) $item->source);
                        $title  = trim((string) $item->title);
                        if ($source !== '' && str_ends_with($title, " - {$source}")) {
                            $title = trim(substr($title, 0, -strlen(" - {$source}")));
                        }

                        $publishedAt = '';
                        $rawDate = trim((string) $item->pubDate);
                        if ($rawDate !== '') {
                            try {
                                $publishedAt = Carbon::parse($rawDate)->format('d/m/Y');
                            } catch (\Throwable) {
                                $publishedAt = '';
                            }
                        }

                        $items[] = [
                            'title'        => $title,
                            'source'       => $source ?: 'Portal de Notícias',
                            'url'          => trim((string) $item->link),
                            'published_at' => $publishedAt,
                        ];
                    }
                }
            }
        } catch (\Throwable $e) {
            report($e);
        }

        if (count($items) > 0) {
            Cache::put('cultural_news', $items, now()->addHours(2));
        }

        return response()->json([
            'data' => $items,
        ]);
    }
}
