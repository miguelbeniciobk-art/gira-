import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/src/db';
import { transactions } from '@/src/db/schema';
import { eq } from 'drizzle-orm';
import { runMigrations } from '@/src/db/migrate';

export async function GET() {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ 
        error: 'DATABASE_URL is not configured.',
        transactions: [] 
      }, { status: 400 });
    }
    
    // Automatically execute migrations if needed
    await runMigrations();

    const allTransactions = await db.select().from(transactions);
    return NextResponse.json({ success: true, transactions: allTransactions });
  } catch (error: any) {
    console.error('Error fetching transactions:', error);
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
    const { id, productId, productName, sku, type, quantity, user, location, date, time, status } = body;

    if (!id || !productId || !productName || !sku || !type || quantity === undefined) {
      return NextResponse.json({ error: 'Missing required field.' }, { status: 400 });
    }

    // Upsert transaction
    await db.insert(transactions)
      .values({
        id,
        productId,
        productName,
        sku,
        type,
        quantity,
        user: user || 'Unknown',
        location: location || 'General',
        date: date || '',
        time: time || '',
        status: status || 'Completed',
      })
      .onConflictDoUpdate({
        target: transactions.id,
        set: {
          productId,
          productName,
          sku,
          type,
          quantity,
          user: user || 'Unknown',
          location: location || 'General',
          date: date || '',
          time: time || '',
          status: status || 'Completed',
        }
      });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error upserting transaction:', error);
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
      return NextResponse.json({ error: 'Missing transaction ID.' }, { status: 400 });
    }

    await db.delete(transactions).where(eq(transactions.id, id));
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting transaction:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
