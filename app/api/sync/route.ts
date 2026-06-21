import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/src/db';
import { products, transactions } from '@/src/db/schema';
import { runMigrations } from '@/src/db/migrate';

export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ 
        error: 'DATABASE_URL is not configured.',
        success: false
      }, { status: 400 });
    }

    // Automatically execute migrations if needed
    await runMigrations();

    const body = await req.json();
    const { localProducts = [], localTransactions = [] } = body;

    // 1. Sync Products (Upsert any local products from client)
    for (const prod of localProducts) {
      if (!prod.id || !prod.name) continue;
      await db.insert(products)
        .values({
          id: prod.id,
          name: prod.name,
          sku: prod.sku || '',
          category: prod.category || 'General',
          stock: prod.stock || 0,
          minStock: prod.minStock || 0,
          image: prod.image || '',
        })
        .onConflictDoUpdate({
          target: products.id,
          set: {
            name: prod.name,
            sku: prod.sku || '',
            category: prod.category || 'General',
            stock: prod.stock || 0,
            minStock: prod.minStock || 0,
            image: prod.image || '',
          }
        });
    }

    // 2. Sync Transactions (Upsert any local transactions from client)
    for (const tx of localTransactions) {
      if (!tx.id || !tx.productId || !tx.productName) continue;
      await db.insert(transactions)
        .values({
          id: tx.id,
          productId: tx.productId,
          productName: tx.productName,
          sku: tx.sku || '',
          type: tx.type || 'entrada',
          quantity: tx.quantity || 0,
          user: tx.user || 'Unknown',
          location: tx.location || 'General',
          date: tx.date || '',
          time: tx.time || '',
          status: tx.status || 'Completed',
        })
        .onConflictDoUpdate({
          target: transactions.id,
          set: {
            productId: tx.productId,
            productName: tx.productName,
            sku: tx.sku || '',
            type: tx.type || 'entrada',
            quantity: tx.quantity || 0,
            user: tx.user || 'Unknown',
            location: tx.location || 'General',
            date: tx.date || '',
            time: tx.time || '',
            status: tx.status || 'Completed',
          }
        });
    }

    // 3. Retrieve consolidated lists from the database to return
    const dbProducts = await db.select().from(products);
    const dbTransactions = await db.select().from(transactions);

    return NextResponse.json({
      success: true,
      products: dbProducts,
      transactions: dbTransactions
    });

  } catch (error: any) {
    console.error('Error in sync API:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
