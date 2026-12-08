<?php

namespace App\Http\Controllers;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;
use App\Models\Product;
use App\Models\User;
use App\Models\ProductImage;
use App\Models\Category;
use App\Models\Notification;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Storage;

class ProductController extends Controller
{


            // Create Product
                
        
public function store(Request $request)
{
    $request->validate([
        'title' => 'required|string',
        'price' => 'required|numeric',
        'currency' => 'required|string',
        'category_id' => 'nullable|exists:categories,id',
        'new_parent' => 'nullable|string',
        'new_subcategory' => 'nullable|string',
        'parent_id' => 'nullable|exists:categories,id',
        'front_image' => 'nullable|image|max:2048',
        'back_image' => 'nullable|image|max:2048',
        'side_image' => 'nullable|image|max:2048',
        'images.*' => 'nullable|image|max:2048',
        'delivery_price' => 'nullable|numeric',
        'brand_name' => 'nullable|string',
        'company_type' => 'nullable|string',
        'sale_type' => 'nullable|string|in:online,physical',
        'location' => 'required|string',
        'address' => 'nullable|string',
        'delivery_method' => 'nullable|string',
        'delivery_time_ratio' => 'nullable|string',
        'discount' => 'nullable|numeric',
        'charges' => 'nullable|numeric',
        'key_features' => 'nullable|array',
        'specifications' => 'nullable|array',
    ]);

    $user = auth()->user();

    if (!$user) {
        return response()->json([
            'message' => 'User not authenticated'
        ], 401);
    }

    $front = null;
    $back = null;
    $side = null;
    $pdf = null;

    // Store product images in Cloudflare R2
    if ($request->hasFile('front_image')) {
        $front = $request->file('front_image')->store('products', 'r2');
    }

    if ($request->hasFile('back_image')) {
        $back = $request->file('back_image')->store('products', 'r2');
    }

    if ($request->hasFile('side_image')) {
        $side = $request->file('side_image')->store('products', 'r2');
    }

    // Store PDF in Cloudflare R2
    if ($request->hasFile('pdf_file')) {
        $pdf = $request->file('pdf_file')->store('books', 'r2');
    }

    $totalPrice = $request->price;

    if ($request->discount) {
        $totalPrice -= $request->discount;
    }

    if ($request->charges) {
        $totalPrice += $request->charges;
    }

    $parentId = null;
    $categoryId = null;

    if ($request->new_parent) {
        $parent = Category::firstOrCreate(
            ['slug' => Str::slug($request->new_parent)],
            ['name' => $request->new_parent]
        );

        $parentId = $parent->id;
    } else {
        $parentId = $request->parent_id ?? null;
    }

    if ($request->new_subcategory) {

        if (!$parentId) {
            return response()->json([
                'message' => 'You must select or create a parent category for the new subcategory'
            ], 422);
        }

        $subcategory = Category::firstOrCreate(
            [
                'slug' => Str::slug($request->new_subcategory),
                'parent_id' => $parentId,
            ],
            [
                'name' => $request->new_subcategory,
            ]
        );

        $categoryId = $subcategory->id;

    } elseif ($request->category_id) {
        $categoryId = $request->category_id;

    } else {
        return response()->json([
            'message' => 'You must select a category or create a new subcategory'
        ], 422);
    }

    $saleType = $request->sale_type ?? 'physical';

    $product = Product::create([
        'user_id' => $user->id,
        'title' => $request->title,
        'author' => $request->author,
        'description' => $request->description,
        'price' => $request->price,
        'discount' => $request->discount ?? 0,
        'charges' => $request->charges ?? 0,
        'currency' => $request->currency,
        'stock' => $request->stock ?? 0,
        'brand_name' => $request->brand_name,
        'company_type' => $request->company_type,
        'company_available' => $request->company_available,
        'location' => $request->location,
        'address' => $request->address,
        'delivery_method' => $request->delivery_method,
        'delivery_time' => $request->delivery_time,
        'delivery_price' => $request->delivery_price,
        'category_id' => $categoryId,
        'front_image' => $front,
        'back_image' => $back,
        'side_image' => $side,
        'pdf_file' => $pdf,
        'is_digital' => $request->is_digital ?? false,
        'sale_type' => $saleType,
        'downloadable' => $request->downloadable ?? 'no',
        'key_features' => $request->key_features ?? [],
        'specifications' => $request->specifications ?? [],
        'total_price' => $totalPrice,
        'parent_id' => $parentId,
        'new_subcategory' => $request->new_subcategory,
    ]);

    // Store gallery images in Cloudflare R2
    if ($request->hasFile('images')) {
        foreach ($request->file('images') as $index => $img) {

            $path = $img->store('product_gallery', 'r2');

            ProductImage::create([
                'product_id' => $product->id,
                'image_path' => $path,
                'position' => $request->positions[$index] ?? 'gallery'
            ]);
        }
    }

    // ==========================================
    // FOLLOWERS + CHAT LIST PRODUCT NOTIFICATIONS
    // ==========================================

    $sellerName = trim(
        $user->first_name . ' ' . $user->last_name
    );

    // Get users who follow this seller
    $followerIds = DB::table('user_followers')
        ->where('user_id', $user->id)
        ->pluck('follower_id');

    // Get seller's approved upgrade
    $upgrade = $user->upgrade;

    // Only notify private chat contacts when tagging is enabled
    $chatUserIds = collect();

    if (
        $upgrade &&
        $upgrade->status === 'approved' &&
        $upgrade->tag_enabled
    ) {
        $chatUserIds = DB::table('chat_user as my_chat')
            ->join('chat_user as other_chat', 'my_chat.chat_id', '=', 'other_chat.chat_id')
            ->join('chats', 'chats.id', '=', 'my_chat.chat_id')
            ->where('my_chat.user_id', $user->id)
            ->where('chats.type', 'private')
            ->where('other_chat.user_id', '!=', $user->id)
            ->pluck('other_chat.user_id');
    }

    $recipientIds = $followerIds
        ->merge($chatUserIds)
        ->unique()
        ->reject(fn ($id) => (int) $id === (int) $user->id);

    foreach ($recipientIds as $recipientId) {

        Notification::create([
            'user_id' => $recipientId,
            'type' => 'new_product',
            'data' => json_encode([
                'product_id' => $product->id,
                'title' => $product->title,
                'seller_id' => $user->id,
                'seller_name' => $sellerName,
                'location' => $product->location,
                'notification_source' => $followerIds->contains($recipientId)
                    ? 'following'
                    : 'tag_enabled',
            ]),
            'redirect_url' => "/product/{$product->id}",
            'read' => false,
        ]);
    }

    // ==========================================
    // NOTIFY USERS IN THE SAME LOCATION
    // ==========================================

    $productLocation = trim($product->location);

    if ($productLocation !== '') {

        $users = User::where('id', '!=', $user->id)
            ->whereNotNull('location')
            ->whereRaw('LOWER(TRIM(location)) = ?', [
                strtolower($productLocation)
            ])
            ->get();

        foreach ($users as $receiver) {

            Notification::create([
                'user_id' => $receiver->id,
                'type' => 'new_product',
                'data' => json_encode([
                    'product_id' => $product->id,
                    'title' => $product->title,
                    'location' => $product->location,
                    'seller_id' => $user->id,
                    'seller_name' => $sellerName,
                ]),
                'redirect_url' => "/product/{$product->id}",
                'read' => false,
            ]);
        }
    }

    return response()->json([
        'message' => 'Product created',
        'product' => $product
    ]);
}
   
        
    private function productVisibleInLocation(
            Product $product,
            string $location,
            array $locations
        ): bool {

    if (
        auth()->check() &&
        $product->user_id == auth()->id()
    ) {
        return true;
    }

    if ($product->location === $location) {
        return true;
    }

    if (!$product->visibility_unlocked) {
        return false;
    }

    if ((int) $product->visibility === 100) {
        return true;
    }

    $visibility = (int) $product->visibility;


    if (!in_array(
        $visibility,
        [25, 50, 75],
        true
    )) {
        return false;
    }

    $locations = collect($locations)
        ->filter(fn ($item) => filled($item))
        ->unique()
        ->values()
        ->toArray();


    if (count($locations) === 0) {
        return false;
    }

    $totalLocations = count($locations);

    $allowedLocations = (int) ceil(
        ($totalLocations * $visibility) / 100
    );

    $productLocation = $product->location;

    $locationScores = [];


    foreach ($locations as $availableLocation) {

        $locationScores[$availableLocation] =
            md5(
                $product->id .
                '|' .
                $availableLocation
            );

    }

    asort($locationScores);

    $selectedLocations = array_slice(
        array_keys($locationScores),
        0,
        $allowedLocations
    );


    if (
        $productLocation &&
        !in_array(
            $productLocation,
            $selectedLocations,
            true
        )
    ) {

        if (count($selectedLocations) > 0) {

            array_pop($selectedLocations);

        }

        $selectedLocations[] =
            $productLocation;
    }


    return in_array(
        $location,
        $selectedLocations,
        true
    );
}

private function attachProductImageUrls($products)
{
    $products = $products instanceof \Illuminate\Support\Collection
        ? $products
        : collect([$products]);

    foreach ($products as $product) {

        foreach ([
            'front_image',
            'back_image',
            'side_image',
            'pdf_file',
        ] as $field) {

            if ($product->{$field}) {
                $product->{$field . '_url'} =
                    Storage::disk('r2')->url($product->{$field});
            }
        }

        foreach ($product->images as $image) {

            if ($image->image_path) {
                $image->image_url =
                    Storage::disk('r2')->url($image->image_path);
            }
        }
    }

    return $products;
}

    public function index(Request $request)
{
    $user = $request->user();

    $userLocation = $user?->location;

    $selectedLocation = $request->query(
        'location',
        $userLocation
    );

    $locations = Product::query()
        ->whereNotNull('location')
        ->where('location', '!=', '')
        ->select('location')
        ->distinct()
        ->orderBy('location')
        ->pluck('location')
        ->filter()
        ->unique()
        ->values()
        ->toArray();

    $allProducts = Product::with('images')
        ->withCount('reviews')
        ->latest()
        ->get();

    $visibleProducts = $allProducts
        ->filter(function ($product) use (
            $selectedLocation,
            $locations,
            $user
        ) {

            if (
                $user &&
                $product->user_id == $user->id
            ) {
                return true;
            }

            if (!$selectedLocation) {
                return false;
            }

            return $this->productVisibleInLocation(
                $product,
                $selectedLocation,
                $locations
            );

        })
        ->values();

    $perPage = 20;

    $currentPage = max(
        1,
        (int) $request->query('page', 1)
    );

    $total = $visibleProducts->count();

    $lastPage = max(
        1,
        (int) ceil($total / $perPage)
    );

    $products = $visibleProducts
        ->slice(
            ($currentPage - 1) * $perPage,
            $perPage
        )
        ->values();

    // Attach Cloudflare R2 URLs
    $products = $this->attachProductImageUrls($products);

    $locationHasProducts = $visibleProducts->isNotEmpty();

    return response()->json([
        'data' => $products,

        'current_page' => $currentPage,

        'last_page' => $lastPage,

        'per_page' => $perPage,

        'total' => $total,

        'user_location' => $userLocation,

        'selected_location' => $selectedLocation,

        'location_has_products' => $locationHasProducts,

        'locations' => $locations,
    ]);
}
            public function show($id)
{
    $product = Product::with([
        'images',
        'reviews.user'
    ])
        ->withCount('reviews')
        ->findOrFail($id);

    $this->attachProductImageUrls(collect([$product]));

    return response()->json($product);
}


            public function myProducts()
{
    $products = Product::with('images')
        ->where('user_id', auth()->id())
        ->latest()
        ->get();

    $this->attachProductImageUrls($products);

    return response()->json($products);
}



            // User Product Update
          
public function update(Request $request, $id)
{
    $product = Product::where('id', $id)
        ->where('user_id', auth()->id())
        ->firstOrFail();

    $data = $request->only([
        'title',
        'author',
        'description',
        'price',
        'stock',
        'discount',
        'currency',
        'location',
        'delivery_time',
        'delivery_method',
        'delivery_price',
        'downloadable',
        'sale_type',
        'company_type',
        'company_available',
        'brand_name',
    ]);

    $data = array_filter($data, fn($v) => !is_null($v));

    // JSON fields
    if ($request->has('key_features')) {
        $data['key_features'] = is_array($request->key_features)
            ? $request->key_features
            : json_decode($request->key_features, true);
    }

    if ($request->has('specifications')) {
        $data['specifications'] = is_array($request->specifications)
            ? $request->specifications
            : json_decode($request->specifications, true);
    }

    // Replace single files using Cloudflare R2
    foreach ([
        'front_image',
        'back_image',
        'side_image',
        'pdf_file'
    ] as $fileField) {

        if ($request->hasFile($fileField)) {

            $newPath = $request->file($fileField)
                ->store('products', 'r2');

            // Delete old file after new upload succeeds
            $this->deleteProductFile($product->{$fileField});

            $data[$fileField] = $newPath;
        }
    }

    // Update product
    $product->update($data);

    // Debug received files
    \Log::info('PRODUCT FILES RECEIVED:', [
        'files' => array_keys($request->allFiles()),
        'product_id' => $product->id,
    ]);

    // Replace gallery images
    if ($request->hasFile('images')) {

        // Delete old gallery files
        foreach ($product->images as $old) {
            $this->deleteProductFile($old->image_path);
        }

        $product->images()->delete();

        // Store new gallery images in R2
        foreach ($request->file('images') as $img) {

            $path = $img->store('product_gallery', 'r2');

            $product->images()->create([
                'image_path' => $path,
                'position' => 'gallery'
            ]);
        }
    }

    $product->load('images');

    // Attach image URLs
    foreach ([
        'front_image',
        'back_image',
        'side_image',
        'pdf_file'
    ] as $field) {

        $product->{$field . '_url'} =
            $this->productFileUrl($product->{$field});
    }

    foreach ($product->images as $image) {
        $image->image_url =
            $this->productFileUrl($image->image_path);
    }

    return response()->json([
        'message' => 'Updated successfully',
        'product' => $product,
    ]);
}


public function destroy($id)
{
    $product = Product::where('id', $id)
        ->where('user_id', auth()->id())
        ->firstOrFail();

    // Delete main product files
    foreach ([
        'front_image',
        'back_image',
        'side_image',
        'pdf_file'
    ] as $field) {
        $this->deleteProductFile($product->{$field});
    }

    // Delete gallery files
    foreach ($product->images as $image) {
        $this->deleteProductFile($image->image_path);
    }

    // Delete gallery database records
    $product->images()->delete();

    // Delete product
    $product->delete();

    return response()->json([
        'message' => 'Product deleted'
    ]);
}

private function productFileUrl($path)
{
    if (!$path) {
        return null;
    }

    if (Storage::disk('r2')->exists($path)) {
        return Storage::disk('r2')->url($path);
    }

    if (Storage::disk('public')->exists($path)) {
        return Storage::disk('public')->url($path);
    }

    return null;
}

private function deleteProductFile($path)
{
    if (!$path) {
        return;
    }

    if (Storage::disk('r2')->exists($path)) {
        Storage::disk('r2')->delete($path);
    } elseif (Storage::disk('public')->exists($path)) {
        Storage::disk('public')->delete($path);
    }
}

public function productsByIds(Request $request)
{
    $products = Product::with('images')
        ->whereIn('id', $request->input('ids', []))
        ->get();

    foreach ($products as $product) {

        foreach ([
            'front_image',
            'back_image',
            'side_image',
            'pdf_file'
        ] as $field) {

            $product->{$field . '_url'} =
                $this->productFileUrl($product->{$field});
        }

        foreach ($product->images as $image) {
            $image->image_url =
                $this->productFileUrl($image->image_path);
        }
    }

    return response()->json($products);
}


    public function searchProduct(Request $request)
{
    $q = $request->query('q');

    $products = Product::where('title', 'like', "%{$q}%")
        ->take(10)
        ->get()
        ->map(function ($product) {

            $image = $this->productFileUrl(
                $product->front_image
            );

            return [
                'id' => $product->id,
                'title' => $product->title,
                'image' => $image ?? asset('placeholder.png'),
            ];
        });

    $categories = Category::where('name', 'like', "%{$q}%")
        ->take(10)
        ->get(['id', 'name', 'parent_id'])
        ->map(function ($cat) {

            return [
                'id' => $cat->id,
                'name' => $cat->name,
                'type' => $cat->parent_id ? 'child' : 'parent',
            ];
        });

    return response()->json([
        'products' => $products,
        'categories' => $categories,
    ]);
}

public function download($id)
{
    $order = OrderItem::where('product_id', $id)
        ->where('user_id', auth()->id())
        ->firstOrFail();

    $product = Product::findOrFail($id);

    if (!$product->pdf_file) {
        return response()->json([
            'message' => 'PDF file not found'
        ], 404);
    }

    // Check R2 first
    if (Storage::disk('r2')->exists($product->pdf_file)) {
        $disk = Storage::disk('r2');
    }
    // Fallback to older public files
    elseif (Storage::disk('public')->exists($product->pdf_file)) {
        $disk = Storage::disk('public');
    } else {
        return response()->json([
            'message' => 'PDF file not found'
        ], 404);
    }

    $filename = 'product_' . $product->id . '.pdf';

    return $disk->download(
        $product->pdf_file,
        $filename,
        [
            'Content-Type' => 'application/pdf',
        ]
    );
}

}
