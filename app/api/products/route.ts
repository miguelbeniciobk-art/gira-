import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/src/db';
import { products } from '@/src/db/schema';
import { eq } from 'drizzle-orm';
import { runMigrations } from '@/src/db/migrate';

export async function GET() {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ 
        error: 'DATABASE_URL is not configured.',
        products: [] 
      }, { status: 400 });
    }
    
    // Automatically execute migrations if needed
    await runMigrations();
    
    const allProducts = await db.select().from(products);
    return NextResponse.json({ success: true, products: allProducts });
  } catch (error: any) {
    console.error('Error fetching products:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ error: 'DATABASE_URL is not configured.' }, { status: 400 });
    }
    
    // Automatically execute migrations if needed
    await runMigrations();

    const body = await req.json();
    const { id, name, sku, category, stock, minStock, image } = body;

    if (!id || !name || !sku || !category) {
      return NextResponse.json({ error: 'Missing required field.' }, { status: 400 });
    }

    // Upsert product
    await db.insert(products)
      .values({
        id,
        name,
        sku,
        category,
        stock: stock || 0,
        minStock: minStock || 0,
        image: image || '',
      })
      .onConflictDoUpdate({
        target: products.id,
        set: {
          name,
          sku,
          category,
          stock: stock || 0,
          minStock: minStock || 0,
          image: image || '',
        }
      });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error upserting product:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ error: 'DATABASE_URL is not configured.' }, { status: 400 });
    }
    
    // Automatically execute migrations if needed
    await runMigrations();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing product ID.' }, { status: 400 });
    }

    await db.delete(products).where(eq(products.id, id));
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting product:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
