import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/src/db';
import { runMigrations } from '@/src/db/migrate';
import fs from 'fs';
import path from 'path';
import { sql } from 'drizzle-orm';

export async function GET() {
  try {
    const isUrlConfigured = !!process.env.DATABASE_URL;
    const isClientUrlConfigured = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
    const isClientKeyConfigured = !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    let dbHost = 'Não configurado';
    let dbName = 'Não configurado';
    
    if (isUrlConfigured) {
      try {
        // Safe extraction of host and db name
        const match = process.env.DATABASE_URL!.match(/@([^:/]+)(?::\d+)?\/([^?]+)/);
        if (match) {
          dbHost = match[1];
          dbName = match[2];
        } else {
          dbHost = 'PostgreSQL';
        }
      } catch (e) {
        dbHost = 'PostgreSQL (Oculto/Seguro)';
      }
    }

    let connectionTest = false;
    let connectionError = '';

    if (isUrlConfigured) {
      try {
        // Simple fast ping query to ensure connection is working
        await db.execute(sql`SELECT 1`);
        connectionTest = true;
      } catch (err: any) {
        connectionTest = false;
        connectionError = err.message || 'Erro desconhecido ao conectar.';
      }
    }

    // List local migrations generated in drizzle/
    let migrationsList: string[] = [];
    try {
      const migrationsFolder = path.resolve(process.cwd(), 'drizzle');
      if (fs.existsSync(migrationsFolder)) {
        migrationsList = fs.readdirSync(migrationsFolder)
          .filter(file => file.endsWith('.sql'));
      }
    } catch (e: any) {
      console.error('Error reading migrations folder:', e);
    }

    return NextResponse.json({
      success: true,
      databaseUrlConfigured: isUrlConfigured,
      clientUrlConfigured: isClientUrlConfigured,
      clientKeyConfigured: isClientKeyConfigured,
      dbDetails: {
        host: dbHost,
        database: dbName
      },
      connectionTestStatus: connectionTest,
      connectionError: connectionError,
      migrations: migrationsList
    });

  } catch (error: any) {
    console.error('Error in Supabase status API:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!process.env.DATABASE_URL) {
      return NextResponse.json({ 
        success: false, 
        error: 'DATABASE_URL não configurada no arquivo de ambiente.' 
      }, { status: 400 });
    }

    // Force run drizzle migrations
    const result = await runMigrations();
    
    if (result.success) {
      return NextResponse.json({ 
        success: true, 
        message: 'Migrações do Drizzle aplicadas/verificadas com sucesso no Supabase!' 
      });
    } else {
      return NextResponse.json({ 
        success: false, 
        error: result.error || 'Erro ao aplicar migrations.' 
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error('Error post migrate status API:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
