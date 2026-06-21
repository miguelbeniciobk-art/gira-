/* eslint-disable */
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { 
  LayoutDashboard, 
  Package, 
  ArrowLeftRight, 
  Settings, 
  Plus, 
  Search, 
  Download, 
  ChevronLeft, 
  ChevronRight, 
  AlertTriangle, 
  CheckCircle, 
  Warehouse, 
  TrendingUp, 
  DollarSign, 
  X, 
  Check, 
  MoreVertical, 
  Bell, 
  ShieldCheck, 
  FolderOpen, 
  Layers, 
  Users, 
  LogOut, 
  Pencil, 
  Trash2,
  SlidersHorizontal,
  ChevronDown,
  Droplet,
  Zap,
  Snowflake,
  Filter,
  Scissors,
  Wrench,
  Lock,
  LogIn,
  Key,
  Eye,
  FileSpreadsheet,
  FileText,
  MessageSquare,
  ClipboardCheck,
  Printer,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Type definitions
interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  stock: number;
  price?: number;
  minStock: number;
  image: string;
}

interface Transaction {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: 'entrada' | 'saída';
  quantity: number;
  user: string;
  location: string;
  date: string;
  time: string;
  status: 'Completed' | 'Pending' | 'Flagged';
}

function getProductInitials(name: string): string {
  const words = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 0 && !['DE', 'DO', 'DA', 'D', 'EM', 'PARA', 'COM', 'AGUA', 'CAIXA'].includes(w));
  
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).substring(0, 2);
  }
  if (words.length === 1) {
    return words[0].substring(0, 2);
  }
  return 'MT';
}

function GenericProductImage({ category, name, size = 'md' }: { category: string; name: string; size?: 'sm' | 'md' }) {
  const initials = getProductInitials(name);
  
  // Choose icon based on category
  const lowerCat = (category || '').toLowerCase();
  
  let IconComponent = Package;
  let bgClass = 'bg-slate-50 text-slate-800 border border-slate-200';
  
  if (lowerCat.includes('hidrág') || lowerCat.includes('hidraulic') || lowerCat.includes('hidraul')) {
    IconComponent = Droplet;
    bgClass = 'bg-[#e0f2fe] text-[#0369a1] border border-[#bae6fd]';
  } else if (lowerCat.includes('moto') || lowerCat.includes('eletri')) {
    IconComponent = Zap;
    bgClass = 'bg-[#fef3c7] text-[#b45309] border border-[#fde68a]';
  } else if (lowerCat.includes('refrige')) {
    IconComponent = Snowflake;
    bgClass = 'bg-[#ecfeff] text-[#0891b2] border border-[#cffafe]';
  } else if (lowerCat.includes('filtr')) {
    IconComponent = Filter;
    bgClass = 'bg-[#ecfdf5] text-[#047857] border border-[#d1fae5]';
  } else if (lowerCat.includes('fitas') || lowerCat.includes('adess') || lowerCat.includes('adesiv')) {
    IconComponent = Scissors;
    bgClass = 'bg-[#f3e8ff] text-[#7e22ce] border border-[#e9d5ff]';
  } else if (lowerCat.includes('mangue')) {
    IconComponent = Wrench;
    bgClass = 'bg-[#f0fdf4] text-[#15803d] border border-[#dcfce7]';
  } else {
    IconComponent = Package;
    bgClass = 'bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0]';
  }

  if (size === 'sm') {
    return (
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center relative font-sans shrink-0 ${bgClass}`} title={`${name} (${category})`}>
        <IconComponent size={18} strokeWidth={2.2} />
        <span className="absolute bottom-[2px] right-[2px] text-[8px] font-mono font-extrabold bg-white/90 text-gray-800 px-0.5 rounded leading-none border border-black/5 uppercase">
          {initials}
        </span>
      </div>
    );
  }

  return (
    <div className={`w-20 h-20 rounded-xl flex flex-col items-center justify-center relative font-sans shrink-0 shadow-sm ${bgClass}`} title={`${name} (${category})`}>
      <IconComponent size={28} strokeWidth={2} className="opacity-95" />
      <span className="text-[8px] font-mono font-bold tracking-wide text-center mt-1 uppercase leading-none opacity-80 block max-w-full truncate px-1">
        {category}
      </span>
      <span className="absolute bottom-1 right-1 text-[9px] font-mono font-extrabold bg-white/95 text-gray-900 px-1 py-0.5 rounded leading-none border border-black/10 uppercase">
        {initials}
      </span>
    </div>
  );
}

const GIRA_AVATAR_SVG = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%23ffffff" /><stop offset="100%" stop-color="%23cfe6f2" /></linearGradient><linearGradient id="dropGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%230088ff" /><stop offset="100%" stop-color="%23003178" /></linearGradient><linearGradient id="innerDropGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%236be0ff" /><stop offset="100%" stop-color="%2300a2ff" /></linearGradient></defs><rect width="200" height="200" rx="100" fill="url(%23bgGrad)" /><path d="M100,30 C100,30 150,105 150,135 C150,165 128,175 100,175 C72,175 50,165 50,135 C50,105 100,30 100,30 Z" fill="url(%23dropGrad)" /><path d="M100,60 C100,60 135,112 135,135 C135,155 118,162 100,162 C82,162 65,155 65,135 C65,112 100,60 100,60 Z" fill="url(%23innerDropGrad)" opacity="0.9" /></svg>`;

const GIRA_LOGO_SVG = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 220"><defs><linearGradient id="dropGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%230088ff" /><stop offset="100%" stop-color="%23003178" /></linearGradient><linearGradient id="innerDropGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="%236be0ff" /><stop offset="100%" stop-color="%2300a2ff" /></linearGradient></defs><path d="M100,20 C100,20 180,110 180,150 C180,195 144,210 100,210 C56,210 20,195 20,150 C20,110 100,20 100,20 Z" fill="url(%23dropGrad)" /><path d="M100,55 C100,55 155,120 155,150 C155,180 130,190 100,190 C70,190 45,180 45,150 C45,120 100,55 100,55 Z" fill="url(%23innerDropGrad)" opacity="0.9" /><text x="210" y="145" font-family="system-ui, -apple-system, sans-serif" font-weight="950" font-size="115" fill="%23003178" letter-spacing="-2">Gira</text><text x="215" y="195" font-family="system-ui, -apple-system, sans-serif" font-weight="400" font-size="46" fill="%23002f7a" letter-spacing="4">Bebedouros</text></svg>`;

const ADMIN_USERS = [
  {
    username: 'gira1',
    name: 'Gira Operador 1',
    role: 'Gerente de Logística',
    id: '8842',
    avatar: GIRA_AVATAR_SVG,
    password: 'gira2026',
    email: 'gira1@giracontrole.com'
  },
  {
    username: 'gira2',
    name: 'Gira Operador 2',
    role: 'Supervisora de Estoque',
    id: '3219',
    avatar: GIRA_AVATAR_SVG,
    password: 'gira2026',
    email: 'gira2@giracontrole.com'
  },
  {
    username: 'gira3',
    name: 'Gira Operador 3',
    role: 'Coordenador de Operações',
    id: '7104',
    avatar: GIRA_AVATAR_SVG,
    password: 'gira2026',
    email: 'gira3@giracontrole.com'
  }
];

function generateTxId(prefix: string): string {
  return prefix + Math.random().toString(36).substring(2, 11);
}

function generateProductSku(initials: string): string {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `SKU-${initials}-${randomSuffix}`;
}

function generateRandomImageSeed(): number {
  return Math.floor(Math.random() * 1000);
}

function generateNewProductId(): string {
  return 'new_prod_' + Math.random().toString(36).substring(2, 11);
}

export default function GiraControleApp() {
  // ---- STICKY TAB STATES ----
  const [activeTab, setActiveTab] = useState<'dashboard' | 'estoque' | 'levantamento' | 'transações' | 'ajustes'>('dashboard');

  // ---- PHYSICAL INVENTORY / LEVANTAMENTO AUDIT STATES ----
  const [physicalCounts, setPhysicalCounts] = useState<Record<string, number>>({});
  const [auditedItems, setAuditedItems] = useState<Record<string, boolean>>({});
  const [inventoryAdjustNotes, setInventoryAdjustNotes] = useState<Record<string, string>>({});

  // ---- AUTHENTICATION STATES ----
  const [currentUser, setCurrentUser] = useState<{ name: string; role: string; id: string; avatar: string; username: string; isGuest?: boolean } | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Computed tab ensuring guest can only view the inventory tab ("estoque")
  const effectiveTab = currentUser?.isGuest ? 'estoque' : activeTab;

  // ---- DYNAMIC AND PERSISTENT STORAGE ----
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  // Sync physicalCounts when products register
  useEffect(() => {
    if (products.length > 0) {
      setPhysicalCounts(prev => {
        const updated = { ...prev };
        products.forEach(p => {
          if (updated[p.id] === undefined) {
            updated[p.id] = p.stock;
          }
        });
        return updated;
      });
    }
  }, [products]);
  const [categories, setCategories] = useState<string[]>([
    'Hidráulica', 'Motores & Elétrica', 'Refrigeração', 'Filtros', 'Fitas & Adesivos', 'Mangueiras', 'Acessórios'
  ]);
  const [userProfile, setUserProfile] = useState({
    name: 'Gira Operador 1',
    role: 'Gerente de Logística',
    id: '8842',
    avatar: GIRA_AVATAR_SVG
  });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUsername = loginUsername.trim().toLowerCase();
    const cleanPassword = loginPassword.trim();

    // Check if the input is either username or full email
    const adminFound = ADMIN_USERS.find(
      u => (u.username === cleanUsername || u.email.toLowerCase() === cleanUsername) && u.password === cleanPassword
    );

    if (adminFound) {
      const userSession = {
        name: adminFound.name,
        role: adminFound.role,
        id: adminFound.id,
        avatar: adminFound.avatar,
        username: adminFound.username
      };
      
      setCurrentUser(userSession);
      setUserProfile(userSession);
      
      localStorage.setItem('gira_current_user_v2', JSON.stringify(userSession));
      localStorage.setItem('gira_profile_v2', JSON.stringify(userSession));
      
      // Delay toast slightly to allow page transition
      setTimeout(() => {
        triggerToast(`Bem-vindo, ${adminFound.name}! Acesso autorizado.`);
      }, 200);
      setLoginUsername('');
      setLoginPassword('');
    } else {
      triggerToast('Usuário ou senha incorretos. Tente novamente.', 'error');
    }
  };

  const handleGuestLogin = () => {
    const guestUser = {
      name: 'Visitante (Consulta)',
      role: 'Apenas Consulta',
      id: 'VISITANTE',
      avatar: GIRA_AVATAR_SVG,
      username: 'visitante',
      isGuest: true
    };
    setCurrentUser(guestUser);
    setUserProfile(guestUser);
    localStorage.setItem('gira_current_user_v2', JSON.stringify(guestUser));
    localStorage.setItem('gira_profile_v2', JSON.stringify(guestUser));
    
    // Switch to stock tab immediately
    setActiveTab('estoque');
    
    setTimeout(() => {
      triggerToast('Acesso de consulta ativado! Pesquise os produtos livremente.', 'success');
    }, 200);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('gira_current_user_v2');
    triggerToast('Desconexão efetuada com sucesso.');
  };

  // Save changes helper (declared above to avoid declaration reference bugs)
  function saveData(p: Product[], t: Transaction[], c: string[], prof: { name: string; role: string; id: string; avatar: string }) {
    if (typeof window === 'undefined') return;
    localStorage.setItem('gira_products_v2', JSON.stringify(p));
    localStorage.setItem('gira_transactions_v2', JSON.stringify(t));
    localStorage.setItem('gira_categories_v2', JSON.stringify(c));
    localStorage.setItem('gira_profile_v2', JSON.stringify(prof));
  }

  // Load and seed initial database
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedProducts = localStorage.getItem('gira_products_v2');
    const savedTransactions = localStorage.getItem('gira_transactions_v2');
    const savedCategories = localStorage.getItem('gira_categories_v2');
    const savedProfile = localStorage.getItem('gira_profile_v2');
    const savedUser = localStorage.getItem('gira_current_user_v2');

    if (savedUser) {
      setCurrentUser(JSON.parse(savedUser));
    }
    if (savedCategories) setCategories(JSON.parse(savedCategories));
    if (savedProfile) setUserProfile(JSON.parse(savedProfile));

    if (savedProducts && savedTransactions) {
      setProducts(JSON.parse(savedProducts));
      setTransactions(JSON.parse(savedTransactions));
      setAuthLoading(false);
    } else {
      // Default pristine seed products
      const initialProducts: Product[] = [
        {
          id: '1',
          name: 'ADAP CAIXA D AGUA AMANCO 1/2 SC.',
          sku: 'SKU-HID-001',
          category: 'Hidráulica',
          stock: 2,
          price: 15.50,
          minStock: 2,
          image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDaZ0pkgsE-x06tP7Bx3UUcKaDRPpHwb0uBeDI0J1_Iqw6h3-VOqcU4zA89Wsv-EgKsoRa2dRYCb5pIUpATmd9beGie2xTmKNOvMAGBieXWWns2gXM_7ozg5T-U1j2vAVFtaTE5oaB2FFbCv_ZCVYJW0J9dGQF2DfLVDDzSOanKMVv8RwgMHZElDUQybcuRnH42yqoZhph6awaSgk-yZ25On3bkrqcI6PgDaUCwv9ct7JcoBUoBBkvRt6Jiaufg1AXR_4unuPYktBs'
        },
        {
          id: '2',
          name: 'CABO DO MOTOR',
          sku: 'SKU-MOT-002',
          category: 'Motores & Elétrica',
          stock: 5,
          price: 35.00,
          minStock: 2,
          image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDB9_iPeSLTsE2AscCzPvHzQYGUkJQY1gnD0Oh_T4wiXmtdsiJ9PEQWexCtW6xSqqU9wgpLojw8kxxz6uwtxFnPGEipqNo0mT9h82TQcO-HfxIg2rXCMA0qAwkKOUa8pkdELNej4oILF-wCT4rqtB-UZ4VtK90Fr84e3riCzymxhodurbT1gtk_QyZCcaq7V-fYTUJWoPNFgxersLesHDT26K_OfdPzUTwHJlG_n70vSBfzNrIE7L0cvnQ3Dm7cEh3KZ38szETuDzw'
        },
        {
          id: '5',
          name: 'CANOPLA',
          sku: 'SKU-HID-005',
          category: 'Hidráulica',
          stock: 0,
          price: 8.90,
          minStock: 10,
          image: 'https://picsum.photos/seed/canopla/300/300'
        },
        {
          id: '6',
          name: 'CAPILAR',
          sku: 'SKU-REF-006',
          category: 'Refrigeração',
          stock: 5,
          price: 22.00,
          minStock: 3,
          image: 'https://picsum.photos/seed/capilar/300/300'
        },
        {
          id: '7',
          name: 'COBRE',
          sku: 'SKU-REF-007',
          category: 'Refrigeração',
          stock: 0,
          price: 120.00,
          minStock: 2,
          image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDB9_iPeSLTsE2AscCzPvHzQYGUkJQY1gnD0Oh_T4wiXmtdsiJ9PEQWexCtW6xSqqU9wgpLojw8kxxz6uwtxFnPGEipqNo0mT9h82TQcO-HfxIg2rXCMA0qAwkKOUa8pkdELNej4oILF-wCT4rqtB-UZ4VtK90Fr84e3riCzymxhodurbT1gtk_QyZCcaq7V-fYTUJWoPNFgxersLesHDT26K_OfdPzUTwHJlG_n70vSBfzNrIE7L0cvnQ3Dm7cEh3KZ38szETuDzw'
        },
        {
          id: '8',
          name: 'CONDENSADOR 3X8 50/100L CX.',
          sku: 'SKU-REF-008',
          category: 'Refrigeração',
          stock: 0,
          price: 85.00,
          minStock: 5,
          image: 'https://picsum.photos/seed/cond38/300/300'
        },
        {
          id: '9',
          name: 'CONDENSADOR 4X8 200L CX.',
          sku: 'SKU-REF-009',
          category: 'Refrigeração',
          stock: 0,
          price: 95.00,
          minStock: 5,
          image: 'https://picsum.photos/seed/cond48/300/300'
        },
        {
          id: '10',
          name: 'CONDENSADOR STAR 20 LITROS CX.',
          sku: 'SKU-REF-010',
          category: 'Refrigeração',
          stock: 0,
          price: 110.00,
          minStock: 2,
          image: 'https://picsum.photos/seed/condstar/300/300'
        },
        {
          id: '11',
          name: 'CONDENSADOR TORRE 25L CX.',
          sku: 'SKU-REF-011',
          category: 'Refrigeração',
          stock: 440,
          price: 135.00,
          minStock: 5,
          image: 'https://picsum.photos/seed/condtorre/300/300'
        },
        {
          id: '12',
          name: 'ESPONJOSO',
          sku: 'SKU-REF-012',
          category: 'Refrigeração',
          stock: 0,
          price: 18.00,
          minStock: 2,
          image: 'https://picsum.photos/seed/esponjoso/300/300'
        },
        {
          id: '13',
          name: 'FILTRO 20/25',
          sku: 'SKU-FIL-013',
          category: 'Filtros',
          stock: 0,
          price: 28.50,
          minStock: 25,
          image: 'https://picsum.photos/seed/filtro20/300/300'
        },
        {
          id: '14',
          name: 'FILTRO 50/100/200',
          sku: 'SKU-FIL-014',
          category: 'Filtros',
          stock: 254,
          price: 32.00,
          minStock: 10,
          image: 'https://picsum.photos/seed/filtro50/300/300'
        },
        {
          id: '15',
          name: 'FILTRO PLANETA AGUA 1137',
          sku: 'SKU-FIL-015',
          category: 'Filtros',
          stock: 0,
          price: 45.00,
          minStock: 100,
          image: 'https://picsum.photos/seed/filtroplaneta/300/300'
        },
        {
          id: '16',
          name: 'FILTRO SILICA',
          sku: 'SKU-FIL-016',
          category: 'Filtros',
          stock: 450,
          price: 12.50,
          minStock: 2,
          image: 'https://picsum.photos/seed/filtrosilica/300/300'
        },
        {
          id: '17',
          name: 'FITA SILVER TAPE',
          sku: 'SKU-FIT-017',
          category: 'Fitas & Adesivos',
          stock: 2,
          price: 24.90,
          minStock: 1,
          image: 'https://picsum.photos/seed/silvetape/300/300'
        },
        {
          id: '18',
          name: 'FITA TRANSPARENTE CX.',
          sku: 'SKU-FIT-018',
          category: 'Fitas & Adesivos',
          stock: 3,
          price: 15.00,
          minStock: 2,
          image: 'https://picsum.photos/seed/fitatransp/300/300'
        },
        {
          id: '19',
          name: 'GAS R134A',
          sku: 'SKU-REF-019',
          category: 'Refrigeração',
          stock: 1,
          price: 65.00,
          minStock: 15,
          image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuA-1IHD3RS0H8RIkyC1uY7Ar_6qz59DNRzKaEg5TKT4kECNsJu2PDBE9AjgjxOhTZA5t4TwICbUZxbxLZ1pgaV7Z_DqQkVtwND0gncvFaOjFLyKmrW6qHBWDF4VAZJOhnw2LQR94zLXFPynpZo0JqNJAWtntpwDxTXQkShqDt1QhdDBVQUCIchrbCb6v9xTCK4ehJR9xspp9g3-nYBwSFiKqK6jEI_cOWSa1kdOJp_NiFl6K4OY0dJ_k0EWsy_lj_pYi3-sQgv8Vyk'
        },
        {
          id: '20',
          name: 'IGATU 576',
          sku: 'SKU-FIL-020',
          category: 'Filtros',
          stock: 119,
          price: 39.90,
          minStock: 0,
          image: 'https://picsum.photos/seed/igatu/300/300'
        },
        {
          id: '21',
          name: 'JATO',
          sku: 'SKU-FIL-021',
          category: 'Filtros',
          stock: 244,
          price: 42.00,
          minStock: 10,
          image: 'https://picsum.photos/seed/jato/300/300'
        },
        {
          id: '22',
          name: 'KIT RALO CX.',
          sku: 'SKU-HID-022',
          category: 'Hidráulica',
          stock: 0,
          price: 5.50,
          minStock: 100,
          image: 'https://picsum.photos/seed/kitralo/300/300'
        },
        {
          id: '23',
          name: 'LUVA BRANCA DE ROSCA',
          sku: 'SKU-HID-023',
          category: 'Hidráulica',
          stock: 1000,
          price: 1.20,
          minStock: 100,
          image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDaZ0pkgsE-x06tP7Bx3UUcKaDRPpHwb0uBeDI0J1_Iqw6h3-VOqcU4zA89Wsv-EgKsoRa2dRYCb5pIUpATmd9beGie2xTmKNOvMAGBieXWWns2gXM_7ozg5T-U1j2vAVFtaTE5oaB2FFbCv_ZCVYJW0J9dGQF2DfLVDDzSOanKMVv8RwgMHZElDUQybcuRnH42yqoZhph6awaSgk-yZ25On3bkrqcI6PgDaUCwv9ct7JcoBUoBBkvRt6Jiaufg1AXR_4unuPYktBs'
        },
        {
          id: '24',
          name: 'MANGUEIRA ATOXICA BRANCA ROLO.',
          sku: 'SKU-MAN-024',
          category: 'Mangueiras',
          stock: 98,
          price: 180.00,
          minStock: 20,
          image: 'https://picsum.photos/seed/mangueiraatox/300/300'
        },
        {
          id: '25',
          name: 'MANGUEIRA TRANSPARENTE ROLO.',
          sku: 'SKU-MAN-025',
          category: 'Mangueiras',
          stock: 4,
          price: 95.00,
          minStock: 2,
          image: 'https://picsum.photos/seed/mangueiratransp/300/300'
        },
        {
          id: '26',
          name: 'MICRO VENTILADOR',
          sku: 'SKU-MOT-026',
          category: 'Motores & Elétrica',
          stock: 460,
          price: 55.00,
          minStock: 50,
          image: 'https://picsum.photos/seed/microventilador/300/300'
        },
        {
          id: '27',
          name: 'MOTOR 1/12 127V',
          sku: 'SKU-MOT-027',
          category: 'Motores & Elétrica',
          stock: 0,
          price: 240.00,
          minStock: 100,
          image: 'https://picsum.photos/seed/motor112127/300/300'
        },
        {
          id: '28',
          name: 'MOTOR 1/12 220V',
          sku: 'SKU-MOT-028',
          category: 'Motores & Elétrica',
          stock: 180,
          price: 245.00,
          minStock: 100,
          image: 'https://picsum.photos/seed/motor112220/300/300'
        },
        {
          id: '29',
          name: 'MOTOR 1/4 127V',
          sku: 'SKU-MOT-029',
          category: 'Motores & Elétrica',
          stock: 210,
          price: 320.00,
          minStock: 100,
          image: 'https://picsum.photos/seed/motor14127/300/300'
        },
        {
          id: '30',
          name: 'MOTOR 1/4 220V',
          sku: 'SKU-MOT-030',
          category: 'Motores & Elétrica',
          stock: 60,
          price: 325.00,
          minStock: 100,
          image: 'https://picsum.photos/seed/motor14220/300/300'
        },
        {
          id: '31',
          name: 'PEZINHO',
          sku: 'SKU-ACC-031',
          category: 'Acessórios',
          stock: 0,
          price: 3.50,
          minStock: 8,
          image: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAUJmNjn6KSFvlEqAqNNn8-7TdO0I4DkgLYyK54m98xncmJ5rQyxyEPu6_-dn_rk5uCbNXQm0sKPGJXB1-JCvSi_EnhJmh40Jakhhd__quRC82PLD7PdHdEcU625JvNlNW9idraJe8waTAGtVuu51RkI0x7yBmJeVeibsg6Y1r--ANoc5H9oaD9W_0Jwdc5UkwJft--OsIIYnKSFOG4KdmoimHy5OkFAQOFxwoc56DBZWapuMpgMMeenjK8hu-qyh1rlbm2mJEcqkc'
        },
        {
          id: '32',
          name: 'PLUG TOMADA BEBEDOURO',
          sku: 'SKU-ELE-032',
          category: 'Motores & Elétrica',
          stock: 0,
          price: 4.80,
          minStock: 5,
          image: 'https://picsum.photos/seed/plugtomada/300/300'
        }
      ];

      const initialTransactions: Transaction[] = [
        {
          id: 't1',
          productId: '11',
          productName: 'CONDENSADOR TORRE 25L CX.',
          sku: 'SKU-REF-011',
          type: 'entrada',
          quantity: 440,
          user: 'Carlos Eduardo',
          location: 'Almoxarifado A',
          date: '24 Mai 2024',
          time: '14:32',
          status: 'Completed'
        },
        {
          id: 't2',
          productId: '23',
          productName: 'LUVA BRANCA DE ROSCA',
          sku: 'SKU-HID-023',
          type: 'entrada',
          quantity: 1000,
          user: 'Mariana Silva',
          location: 'Almoxarifado B',
          date: '24 Mai 2024',
          time: '11:15',
          status: 'Completed'
        },
        {
          id: 't3',
          productId: '26',
          productName: 'MICRO VENTILADOR',
          sku: 'SKU-MOT-026',
          type: 'entrada',
          quantity: 460,
          user: 'Ricardo Gomes',
          location: 'Almoxarifado C',
          date: '23 Mai 2024',
          time: '16:50',
          status: 'Completed'
        },
        {
          id: 't4',
          productId: '14',
          productName: 'FILTRO 50/100/200',
          sku: 'SKU-FIL-014',
          type: 'saída',
          quantity: -12,
          user: 'Ana Paula',
          location: 'Manutenção Geral',
          date: '23 Mai 2024',
          time: '09:05',
          status: 'Completed'
        },
        {
          id: 't5',
          productId: '21',
          productName: 'JATO',
          sku: 'SKU-FIL-021',
          type: 'entrada',
          quantity: 244,
          user: 'Carlos Eduardo',
          location: 'Almoxarifado A',
          date: '22 Mai 2024',
          time: '17:15',
          status: 'Completed'
        }
      ];

      setProducts(initialProducts);
      setTransactions(initialTransactions);
      saveData(initialProducts, initialTransactions, categories, userProfile);
      setAuthLoading(false);
    }
  }, []);

  // Synchronizers on updates
  const updateProductList = (newProducts: Product[]) => {
    setProducts(newProducts);
    saveData(newProducts, transactions, categories, userProfile);
  };

  const updateTransactionList = (newTransactions: Transaction[]) => {
    setTransactions(newTransactions);
    saveData(products, newTransactions, categories, userProfile);
  };

  const updateProfile = (newProfile: typeof userProfile) => {
    setUserProfile(newProfile);
    saveData(products, transactions, categories, newProfile);
  };

  const updateCategories = (newCategories: string[]) => {
    setCategories(newCategories);
    saveData(products, transactions, newCategories, userProfile);
  };

  // ---- DYNAMIC COMPUTED METRICS ----
  const totalItemsCount = useMemo(() => {
    return products.reduce((acc, curr) => acc + curr.stock, 0);
  }, [products]);

  const lowStockAlertsCount = useMemo(() => {
    return products.filter(p => p.stock <= p.minStock).length;
  }, [products]);

  // ---- SEARCH, PAGINATION & FILTERS ----
  // Stock View state
  const [stockSearch, setStockSearch] = useState('');
  const [stockCategoryFilter, setStockCategoryFilter] = useState('Todas');
  const [stockPage, setStockPage] = useState(1);
  const itemsPerPage = 6;

  // Levantamento View state
  const [levantamentoSearch, setLevantamentoSearch] = useState('');
  const [levantamentoCategoryFilter, setLevantamentoCategoryFilter] = useState('Todas');
  const [levantamentoFilterDiscrepancy, setLevantamentoFilterDiscrepancy] = useState<'todos' | 'divergencias' | 'conciliados'>('todos');

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(stockSearch.toLowerCase());
      const matchCat = stockCategoryFilter === 'Todas' || p.category === stockCategoryFilter;
      return matchSearch && matchCat;
    });
  }, [products, stockSearch, stockCategoryFilter]);

  const filteredLevantamentoProducts = useMemo(() => {
    return products.filter(p => {
      const matchSearch = p.name.toLowerCase().includes(levantamentoSearch.toLowerCase()) || 
                          p.sku.toLowerCase().includes(levantamentoSearch.toLowerCase());
      const matchCat = levantamentoCategoryFilter === 'Todas' || p.category === levantamentoCategoryFilter;
      
      const pCount = physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock;
      const matchDiv = levantamentoFilterDiscrepancy === 'todos' ||
                       (levantamentoFilterDiscrepancy === 'divergencias' && pCount !== p.stock) ||
                       (levantamentoFilterDiscrepancy === 'conciliados' && pCount === p.stock);

      return matchSearch && matchCat && matchDiv;
    });
  }, [products, levantamentoSearch, levantamentoCategoryFilter, levantamentoFilterDiscrepancy, physicalCounts]);

  const groupedProducts = useMemo(() => {
    const groups: { [key: string]: Product[] } = {};
    
    filteredProducts.forEach(p => {
      let baseName = p.name.trim();
      if (baseName.toUpperCase().startsWith('MOTO ')) {
        baseName = 'MOTOR ' + baseName.substring(5);
      }
      baseName = baseName.replace(/\b(127\s*V|220\s*V|127\s*v|220\s*v)\b/gi, '');
      baseName = baseName.trim().replace(/[-/]+$/, '').trim();
      
      const key = baseName.toUpperCase();
      if (!groups[key]) {
        groups[key] = [];
      }
      groups[key].push(p);
    });
    
    return Object.keys(groups).map((key, index) => {
      const list = groups[key];
      const firstItem = list[0];
      
      const totalStock = list.reduce((sum, item) => sum + item.stock, 0);
      const isLowStock = list.some(item => item.stock <= item.minStock);
      
      let displayName = firstItem.name;
      if (displayName.toUpperCase().startsWith('MOTO ')) {
        displayName = 'MOTOR ' + displayName.substring(5);
      }
      displayName = displayName.replace(/\b(127\s*V|220\s*V|127\s*v|220\s*v)\b/gi, '').trim().replace(/[-/]+$/, '').trim();

      return {
        id: `group-${index}-${key}`,
        displayName,
        category: firstItem.category,
        image: firstItem.image,
        totalStock,
        isLowStock,
        items: list
      };
    });
  }, [filteredProducts]);

  const totalStockPages = Math.ceil(groupedProducts.length / itemsPerPage) || 1;
  const paginatedGroupedProducts = useMemo(() => {
    const start = (stockPage - 1) * itemsPerPage;
    return groupedProducts.slice(start, start + itemsPerPage);
  }, [groupedProducts, stockPage]);

  // Transactions View state
  const [transSearch, setTransSearch] = useState('');
  const [transTypeFilter, setTransTypeFilter] = useState<'Todas' | 'Entradas' | 'Saídas'>('Todas');
  const [transPage, setTransPage] = useState(1);
  const transPerPage = 6;

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const matchSearch = t.productName.toLowerCase().includes(transSearch.toLowerCase()) || 
                          t.user.toLowerCase().includes(transSearch.toLowerCase());
      
      const matchType = transTypeFilter === 'Todas' || 
                        (transTypeFilter === 'Entradas' && t.type === 'entrada') ||
                        (transTypeFilter === 'Saídas' && t.type === 'saída');
      return matchSearch && matchType;
    });
  }, [transactions, transSearch, transTypeFilter]);

  const totalTransPages = Math.ceil(filteredTransactions.length / transPerPage) || 1;
  const paginatedTransactions = useMemo(() => {
    const start = (transPage - 1) * transPerPage;
    return filteredTransactions.slice(start, start + transPerPage);
  }, [filteredTransactions, transPage]);


  // ---- MODAL CONTROLS ----
  const [showAddStockModal, setShowAddStockModal] = useState(false);
  const [showNewSaleModal, setShowNewSaleModal] = useState(false);
  const [showEditProductModal, setShowEditProductModal] = useState<Product | null>(null);
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false);
  const [whatsAppPhone, setWhatsAppPhone] = useState('');

  // Form states - Add stock
  const [addStockMode, setAddStockMode] = useState<'existing' | 'new'>('existing');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [addedQuantity, setAddedQuantity] = useState(1);
  const [newProdName, setNewProdName] = useState('');
  const [newProdSku, setNewProdSku] = useState('');
  const [newProdCategory, setNewProdCategory] = useState('');
  const [newProdMinStock, setNewProdMinStock] = useState(15);

  // Form states - New Sale
  const [saleProductId, setSaleProductId] = useState('');
  const [saleQuantity, setSaleQuantity] = useState(1);
  const [saleLocation, setSaleLocation] = useState('Expedição B');
  const [saleRecipient, setSaleRecipient] = useState('Cliente Central');

  // Toasts or feedback alerts
  const [feedbackToast, setFeedbackToast] = useState<{message: string; type: 'success' | 'error' | 'warning'} | null>(null);
  
  const triggerToast = (msg: string, type: 'success' | 'error' | 'warning' = 'success') => {
    setFeedbackToast({ message: msg, type });
    setTimeout(() => setFeedbackToast(null), 3000);
  };

  // ---- FORM MUTATIONS ----
  
  // Submit new sale
  const handleNewSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser?.isGuest) {
      triggerToast('Acesso de visitante (apenas consulta). Autentique-se com gira1, gira2 ou gira3 para registrar saídas.', 'warning');
      return;
    }
    if (!saleProductId) {
      triggerToast('Por favor, selecione um produto.', 'error');
      return;
    }
    const product = products.find(p => p.id === saleProductId);
    if (!product) return;

    if (product.stock < saleQuantity) {
      triggerToast(`Estoque insuficiente! Apenas ${product.stock} unidades disponíveis.`, 'error');
      return;
    }

    // Execute Stock decrease
    const updated = products.map(p => {
      if (p.id === saleProductId) {
        return { ...p, stock: p.stock - saleQuantity };
      }
      return p;
    });

    const now = new Date();
    const formattedDate = now.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
    const formattedTime = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    // Generate Transaction Log
    const newTx: Transaction = {
      id: generateTxId('tx_sale_'),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      type: 'saída',
      quantity: -saleQuantity,
      user: userProfile.name,
      location: saleLocation,
      date: formattedDate,
      time: formattedTime,
      status: 'Completed'
    };

    updateProductList(updated);
    updateTransactionList([newTx, ...transactions]);
    setShowNewSaleModal(false);
    triggerToast('Saída registrada e estoque atualizado com sucesso!');
    
    // reset form fields
    setSaleProductId('');
    setSaleQuantity(1);
  };

  // Submit add stock
  const handleAddStock = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser?.isGuest) {
      triggerToast('Acesso de visitante (apenas consulta). Autentique-se com gira1, gira2 ou gira3 para registrar entradas/cadastrar itens.', 'warning');
      return;
    }

    if (addStockMode === 'existing') {
      if (!selectedProductId) {
        triggerToast('Selecione um produto existente.', 'error');
        return;
      }
      const product = products.find(p => p.id === selectedProductId);
      if (!product) return;

      const updated = products.map(p => {
        if (p.id === selectedProductId) {
          return { ...p, stock: p.stock + addedQuantity };
        }
        return p;
      });

      const now = new Date();
      const formattedDate = now.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
      const formattedTime = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      const newTx: Transaction = {
        id: generateTxId('tx_add_'),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: 'entrada',
        quantity: addedQuantity,
        user: userProfile.name,
        location: 'Almoxarifado Central',
        date: formattedDate,
        time: formattedTime,
        status: 'Completed'
      };

      updateProductList(updated);
      updateTransactionList([newTx, ...transactions]);
      setShowAddStockModal(false);
      triggerToast(`Adicionadas ${addedQuantity} unidades ao item ${product.name}!`);

      // reset
      setSelectedProductId('');
      setAddedQuantity(1);
    } else {
      // New Product registry
      if (!newProdName || !newProdCategory) {
        triggerToast('Por favor, preencha todos os campos obrigatórios.', 'error');
        return;
      }

      const initials = getProductInitials(newProdName);
      const generatedSku = generateProductSku(initials);

      const randomImageSeed = generateRandomImageSeed();
      const newProduct: Product = {
        id: generateNewProductId(),
        name: newProdName,
        sku: generatedSku,
        category: newProdCategory,
        stock: addedQuantity,
        minStock: newProdMinStock || 10,
        image: `https://picsum.photos/seed/${randomImageSeed}/300/300`
      };

      const now = new Date();
      const formattedDate = now.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
      const formattedTime = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

      const newTx: Transaction = {
        id: generateTxId('tx_new_'),
        productId: newProduct.id,
        productName: newProduct.name,
        sku: newProduct.sku,
        type: 'entrada',
        quantity: addedQuantity,
        user: userProfile.name,
        location: 'Entrada Inicial',
        date: formattedDate,
        time: formattedTime,
        status: 'Completed'
      };

      updateProductList([...products, newProduct]);
      updateTransactionList([newTx, ...transactions]);
      setShowAddStockModal(false);
      triggerToast(`Novo produto "${newProdName}" registrado com ${addedQuantity} unidades no estoque!`);

      // reset
      setNewProdName('');
      setNewProdSku('');
      setNewProdCategory('');
      setNewProdMinStock(15);
      setAddedQuantity(1);
    }
  };

  // Edit product
  const handleEditProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser?.isGuest) {
      triggerToast('Acesso de visitante (apenas consulta). Autentique-se com um operador para editar informações.', 'warning');
      return;
    }
    if (!showEditProductModal) return;

    const updated = products.map(p => {
      if (p.id === showEditProductModal.id) {
        return showEditProductModal;
      }
      return p;
    });

    updateProductList(updated);
    setShowEditProductModal(null);
    triggerToast('Informações do produto atualizadas com sucesso!');
  };

  // Delete product
  const handleDeleteProduct = (productId: string) => {
    if (currentUser?.isGuest) {
      triggerToast('Acesso de visitante (apenas consulta). Autentique-se com um operador para deletar itens.', 'warning');
      return;
    }
    if (confirm('Tem certeza de que deseja excluir este produto do catálogo? Esta ação é irreversível.')) {
      const updated = products.filter(p => p.id !== productId);
      updateProductList(updated);
      triggerToast('Produto removido catalogado.');
    }
  };

  // ---- CSV DOWNLOAD HANDLER ----
  const exportTransactionsToCSV = () => {
    try {
      const headers = ['ID', 'Data', 'Hora', 'Produto', 'Tipo', 'Quantidade', 'Operador', 'Local/Destino'];
      const rows = filteredTransactions.map(t => [
        t.id,
        t.date,
        t.time,
        t.productName.replace(/,/g, ' '),
        t.type,
        t.quantity,
        t.user.replace(/,/g, ' '),
        t.location.replace(/,/g, ' ')
      ]);

      const csvContent = "\uFEFF" + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `GiraControle_Movimentacoes_${new Date().toISOString().slice(0,10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast('Arquivo CSV gerado e baixado com sucesso!');
    } catch (e) {
      triggerToast('Erro ao exportar movimentações.', 'error');
    }
  };

  // ---- EXCEL DOWNLOAD HANDLER ----
  const exportTransactionsToExcel = () => {
    if (currentUser?.isGuest) {
      triggerToast('Acesso restrito para administradores.', 'warning');
      return;
    }
    try {
      let html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
        <head>
          <meta charset="utf-8" />
          <style>
            table { border-collapse: collapse; width: 100%; font-family: sans-serif; }
            th { background-color: #003178; color: #ffffff; font-weight: bold; padding: 10px; border: 1px solid #c3c6d4; }
            td { padding: 8px 12px; border: 1px solid #ededf5; text-align: left; }
            .header-title { font-size: 18px; font-weight: bold; color: #003178; margin-bottom: 20px; }
          </style>
        </head>
        <body>
          <div class="header-title">Relatório de Movimentações - Gira Bebedouros</div>
          <p>Gerado em: ${new Date().toLocaleDateString('pt-BR')} ${new Date().toLocaleTimeString('pt-BR')}</p>
          <p>Operador Responsável: ${currentUser?.name || 'Administrador'}</p>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Data</th>
                <th>Hora</th>
                <th>Produto</th>
                <th>Tipo</th>
                <th>Quantidade</th>
                <th>Operador</th>
                <th>Local/Destino</th>
              </tr>
            </thead>
            <tbody>
      `;

      filteredTransactions.forEach(t => {
        html += `
          <tr>
            <td>${t.id}</td>
            <td>${t.date}</td>
            <td>${t.time}</td>
            <td>${t.productName}</td>
            <td>${t.type === 'entrada' ? 'Entrada' : 'Saída'}</td>
            <td>${t.quantity} un</td>
            <td>${t.user}</td>
            <td>${t.location}</td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </body>
        </html>
      `;

      const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `GiraControle_Relatorio_${new Date().toISOString().slice(0,10)}.xls`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      triggerToast('Relatório em Excel gerado com sucesso!');
    } catch (e) {
      triggerToast('Erro ao exportar Excel.', 'error');
    }
  };

  // ---- PDF DOWNLOAD HANDLER ----
  const exportTransactionsToPDF = () => {
    if (currentUser?.isGuest) {
      triggerToast('Acesso restrito para administradores.', 'warning');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      triggerToast('Por favor, permita pop-ups para exportar o PDF.', 'warning');
      return;
    }

    let tableRows = '';
    filteredTransactions.forEach(t => {
      tableRows += `
        <tr>
          <td>${t.id}</td>
          <td>${t.date} às ${t.time}</td>
          <td style="font-weight: bold; color: #003178;">${t.productName}</td>
          <td>
            <span class="badge ${t.type === 'entrada' ? 'badge-entrada' : 'badge-saida'}">
              ${t.type === 'entrada' ? 'ENTRADA' : 'SAÍDA'}
            </span>
          </td>
          <td style="text-align: right; font-weight: bold;">${t.quantity} un</td>
          <td>${t.user}</td>
          <td>${t.location}</td>
        </tr>
      `;
    });

    const totalEntries = filteredTransactions.filter(t => t.type === 'entrada').reduce((sum, t) => sum + t.quantity, 0);
    const totalExits = filteredTransactions.filter(t => t.type === 'saída').reduce((sum, t) => sum + t.quantity, 0);

    const docContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Relatório de Movimentações - Gira Bebedouros</title>
        <meta charset="utf-8" />
        <style>
          @media print {
            body { margin: 0; padding: 20px; font-family: system-ui, -apple-system, sans-serif; color: #1a1b21; background-color: #fff; }
            @page { size: A4 portrait; margin: 1.2cm; }
          }
          body { font-family: system-ui, -apple-system, sans-serif; color: #1a1b21; padding: 40px; max-width: 900px; margin: 0 auto; background-color: #fff; }
          .header-container { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #003178; padding-bottom: 20px; margin-bottom: 30px; }
          .company-info h1 { margin: 0; font-size: 24px; color: #003178; font-weight: 800; }
          .company-info p { margin: 4px 0 0 0; font-size: 11px; color: #434652; }
          .report-title { font-size: 18px; font-weight: 800; text-transform: uppercase; color: #111; margin-bottom: 20px; text-align: center; letter-spacing: 0.5px; }
          .summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 30px; }
          .summary-card { padding: 15px; border-radius: 8px; border: 1px solid #c3c6d4; background-color: #f8fafc; }
          .summary-card-title { font-size: 10px; font-weight: bold; color: #434652; text-transform: uppercase; margin-bottom: 5px; }
          .summary-card-value { font-size: 18px; font-weight: 800; color: #003178; }
          .summary-card-value.exits { color: #ba1a1a; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 40px; font-size: 11px; }
          th { background-color: #003178; color: #fff; font-weight: bold; text-align: left; padding: 8px 10px; border: 1px solid #003178; text-transform: uppercase; font-size: 9px; letter-spacing: 0.5px; }
          td { padding: 8px 10px; border-bottom: 1px solid #ededf5; border-left: 1px solid #ededf5; border-right: 1px solid #ededf5; }
          tr:nth-child(even) td { background-color: #fcfdfe; }
          .badge { display: inline-block; padding: 2px 6px; font-size: 9px; font-weight: bold; border-radius: 4px; }
          .badge-entrada { color: #071e27; background-color: #cfe6f2; }
          .badge-saida { color: #ba1a1a; background-color: #ffdad6; }
          .footer { margin-top: 50px; text-align: center; border-top: 1px solid #ededf5; padding-top: 20px; font-size: 10px; color: #737783; }
          .signature-area { display: flex; justify-content: space-around; margin-top: 60px; margin-bottom: 40px; }
          .signature-line { width: 220px; border-top: 1px solid #1a1b21; text-align: center; padding-top: 8px; font-size: 11px; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header-container">
          <div class="company-info">
            <h1>GIRA BEBEDOUROS</h1>
            <p>Sistema Corporativo de Circulação de Ativos e Controle de Estoque</p>
            <p>Data de Emissão: ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
          </div>
        </div>

        <div class="report-title">Relatório Consolidado de Movimentações</div>

        <div class="summary-grid">
          <div class="summary-card">
            <div class="summary-card-title">Total de Registros</div>
            <div class="summary-card-value">${filteredTransactions.length} operações</div>
          </div>
          <div class="summary-card">
            <div class="summary-card-title">Volume de Entradas</div>
            <div class="summary-card-value">${totalEntries} unidades</div>
          </div>
          <div class="summary-card">
            <div class="summary-card-title">Volume de Saídas</div>
            <div class="summary-card-value exits">${totalExits} unidades</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 10%;">ID</th>
              <th style="width: 18%;">Data/Hora</th>
              <th style="width: 25%;">Item de Material</th>
              <th style="width: 12%;">Fluxo</th>
              <th style="width: 10%; text-align: right;">Quant.</th>
              <th style="width: 15%;">Responsável</th>
              <th style="width: 10%;">Destino</th>
            </tr>
          </thead>
          <tbody>
            ${tableRows}
          </tbody>
        </table>

        <div class="signature-area">
          <div class="signature-line">
            Responsável pelo Estoque
            <div style="font-size: 9px; font-weight: normal; color: #434652; margin-top: 4px;">Gira Bebedouros Ltda.</div>
          </div>
          <div class="signature-line">
            Auditoria Geral / Logística
            <div style="font-size: 9px; font-weight: normal; color: #434652; margin-top: 4px;">Controle de Ativos</div>
          </div>
        </div>

        <div class="footer">
          Documento oficial gerado eletronicamente pelo Gira Controle de Estoque.
        </div>

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(docContent);
    printWindow.document.close();
    triggerToast('Janela de impressão de PDF gerada com sucesso!');
  };

  // ---- WHATSAPP forwarder ----
  const sendReportToWhatsApp = (phone: string) => {
    if (currentUser?.isGuest) {
      triggerToast('Acesso restrito para administradores.', 'warning');
      return;
    }

    const totalEntries = filteredTransactions.filter(t => t.type === 'entrada').reduce((sum, t) => sum + t.quantity, 0);
    const totalExits = filteredTransactions.filter(t => t.type === 'saída').reduce((sum, t) => sum + t.quantity, 0);

    let message = `💧 *GIRA BEBEDOUROS - RELATÓRIO DE ESTOQUE* 💧\n\n`;
    message += `📋 *Emissão:* ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}\n`;
    message += `👤 *Responsável:* ${currentUser?.name || 'Administrador'}\n`;
    message += `──────────────────────────\n`;
    message += `📊 *Resumo Geral:* \n`;
    message += `🔹 Total de Movimentações: *${filteredTransactions.length}*\n`;
    message += `🟢 Total de Entradas: *${totalEntries} un*\n`;
    message += `🔴 Total de Saídas: *${totalExits} un*\n`;
    message += `──────────────────────────\n\n`;
    message += `📋 *Últimas 5 Movimentações:*\n`;

    const lastFive = filteredTransactions.slice(0, 5);
    lastFive.forEach((t, index) => {
      const emoji = t.type === 'entrada' ? '🟢 entrada' : '🔴 saída';
      message += `${index + 1}. *${t.productName}*\n`;
      message += `   Qtd: ${t.quantity} un | ${emoji}\n`;
      message += `   Local: ${t.location} | Operador: ${t.user}\n\n`;
    });

    if (filteredTransactions.length > 5) {
      message += `_... e mais ${filteredTransactions.length - 5} movimentações no histórico completo._\n`;
    }

    message += `\n🔗 _Gerado via Gira Controle de Estoque Corporativo_`;

    const encodedText = encodeURIComponent(message);
    const cleanPhone = phone.replace(/\D/g, '');

    const waUrl = cleanPhone 
      ? `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`
      : `https://api.whatsapp.com/send?text=${encodedText}`;

    window.open(waUrl, '_blank');
    triggerToast('WhatsApp aberto com sucesso!');
    setShowWhatsAppModal(false);
  };


  // Category dynamic updates
  const [newCatName, setNewCatName] = useState('');
  const [syncing, setSyncing] = useState(false);

  // ---- SUPABASE DETAILS ----
  interface SupabaseDetails {
    databaseUrlConfigured: boolean;
    clientUrlConfigured: boolean;
    clientKeyConfigured: boolean;
    dbDetails: { host: string; database: string };
    connectionTestStatus: boolean;
    connectionError: string;
    migrations: string[];
  }

  const [supabaseDetails, setSupabaseDetails] = useState<SupabaseDetails | null>(null);
  const [loadingSupabaseStatus, setLoadingSupabaseStatus] = useState<boolean>(false);
  const [runningMigrationsState, setRunningMigrationsState] = useState<boolean>(false);

  const fetchSupabaseStatus = async () => {
    setLoadingSupabaseStatus(true);
    try {
      const response = await fetch('/api/supabase/status');
      const data = await response.json();
      if (data.success) {
        setSupabaseDetails(data);
      }
    } catch (error) {
      console.error('Error fetching Supabase status:', error);
    } finally {
      setLoadingSupabaseStatus(false);
    }
  };

  const handleRunMigrations = async () => {
    setRunningMigrationsState(true);
    triggerToast('Iniciando execução das migrações no Supabase...', 'success');
    try {
      const response = await fetch('/api/supabase/status', {
        method: 'POST',
      });
      const data = await response.json();
      if (response.ok && data.success) {
        triggerToast('Migrações aplicadas/concluídas com sucesso!', 'success');
        fetchSupabaseStatus();
      } else {
        throw new Error(data.error || 'Erro desconhecido.');
      }
    } catch (error: any) {
      console.error('Error running migrations:', error);
      triggerToast(`Falha ao rodar migrações: ${error.message}`, 'error');
    } finally {
      setRunningMigrationsState(false);
    }
  };

  useEffect(() => {
    fetchSupabaseStatus();
  }, []);

  const handleSyncSupabase = async () => {
    if (currentUser?.isGuest) {
      triggerToast('Acesso de visitante. Autentique-se para sincronizar.', 'warning');
      return;
    }
    setSyncing(true);
    triggerToast('Iniciando sincronização com Supabase...', 'success');
    try {
      const response = await fetch('/api/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          localProducts: products,
          localTransactions: transactions
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Erro na resposta do servidor.');
      }

      // Update state with synchronized products and transactions
      if (data.products && Array.isArray(data.products)) {
        setProducts(data.products);
      }
      if (data.transactions && Array.isArray(data.transactions)) {
        setTransactions(data.transactions);
      }
      
      // Save changes back to localStorage
      saveData(
        data.products || products,
        data.transactions || transactions,
        categories,
        userProfile
      );

      triggerToast('Sincronização com Supabase realizada com sucesso!', 'success');
    } catch (error: any) {
      console.error('Migration or Sync error:', error);
      triggerToast(`Falha de sincronização. Certifique-se de configurar a variável DATABASE_URL nas configurações do seu app.`, 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleAddCategory = () => {
    if (currentUser?.isGuest) {
      triggerToast('Acesso de visitante (apenas consulta). Autentique-se com um operador para criar categorias.', 'warning');
      return;
    }
    if (!newCatName.trim()) return;
    if (categories.includes(newCatName.trim())) {
      triggerToast('Categoria já existente.', 'error');
      return;
    }
    const updated = [...categories, newCatName.trim()];
    updateCategories(updated);
    setNewCatName('');
    triggerToast('Categoria registrada!');
  };

  const handleRemoveCategory = (cat: string) => {
    if (currentUser?.isGuest) {
      triggerToast('Acesso de visitante (apenas consulta). Autentique-se com um operador para remover categorias.', 'warning');
      return;
    }
    if (products.some(p => p.category === cat)) {
      triggerToast('Não é possível remover. Existem itens associados a esta categoria!', 'error');
      return;
    }
    const updated = categories.filter(c => c !== cat);
    updateCategories(updated);
    triggerToast('Categoria excluída.');
  };


  // ---- DATA VISUALIZATION CHART MATH ----
  // Sum stock amounts across top categories
  const categoryChartStats = useMemo(() => {
    const stats: Record<string, number> = {};
    // summarize
    products.forEach(p => {
      stats[p.category] = (stats[p.category] || 0) + p.stock;
    });

    const activeCats = Object.keys(stats);
    const sorted = activeCats.map(cat => ({
      category: cat,
      stock: stats[cat],
    })).sort((a,b) => b.stock - a.stock).slice(0, 7);

    return sorted;
  }, [products]);

  const maxChartStock = useMemo(() => {
    const values = categoryChartStats.map(s => s.stock);
    return Math.max(...values, 100);
  }, [categoryChartStats]);

  return (
    <div className="bg-[#faf8ff] text-[#1a1b21] min-h-screen pb-28 font-sans antialiased text-sm">
      
      {/* Toast Alert System */}
      <AnimatePresence>
        {feedbackToast && (
          <motion.div 
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-6 py-3.5 rounded-xl shadow-xl border text-white font-semibold ${
              feedbackToast.type === 'error' 
                ? 'bg-[#ba1a1a] border-[#ffdad6]' 
                : feedbackToast.type === 'warning'
                ? 'bg-amber-600 border-amber-300'
                : 'bg-[#0d47a1] border-[#d9e2ff]'
            }`}
          >
            {feedbackToast.type === 'error' || feedbackToast.type === 'warning' ? <AlertTriangle size={18} /> : <CheckCircle size={18} />}
            <span>{feedbackToast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {authLoading ? (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf8ff] font-sans">
          <div className="animate-spin rounded-full h-10 w-10 border-4 border-[#0d47a1]/20 border-t-[#003178] mb-4"></div>
          <p className="text-xs font-semibold text-[#434652] animate-pulse">Carregando portal seguro...</p>
        </div>
      ) : !currentUser ? (
        <div className="min-h-screen relative flex flex-col items-center justify-center bg-radial from-[#ffffff] to-[#e6f0f8] p-4 sm:p-6 md:p-10 font-sans overflow-hidden">
          {/* Background Watermark Droplet */}
          <div className="absolute right-[-10vw] bottom-[-10vh] opacity-[0.04] pointer-events-none select-none z-0">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" className="w-[60vw] h-[60vw] max-w-[800px] text-[#003178]">
              <path fill="currentColor" d="M100,20 C100,20 160,110 160,150 C160,195 124,210 100,210 C76,210 40,195 40,150 C40,110 100,20 100,20 Z" />
            </svg>
          </div>
          <div className="absolute left-[-15vw] top-[-10vh] opacity-[0.03] pointer-events-none select-none z-0">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" className="w-[50vw] h-[50vw] max-w-[700px] text-[#003178]">
              <path fill="currentColor" d="M100,20 C100,20 160,110 160,150 C160,195 124,210 100,210 C76,210 40,195 40,150 C40,110 100,20 100,20 Z" />
            </svg>
          </div>

          <div className="w-full max-w-md flex flex-col items-center gap-6 z-10 animate-fade-in">
            {/* BRAND HEADER & LOGO */}
            <div className="text-center space-y-3">
              <div className="flex justify-center">
                <img src={GIRA_LOGO_SVG} alt="Gira Bebedouros Logo" className="h-[90px] object-contain" />
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#003178] uppercase">
                Gira Controle de Estoque
              </h2>
            </div>

            {/* LOGIN FORM CARD */}
            <div className="w-full bg-white p-6 sm:p-8 rounded-3xl shadow-xl border border-[#c3c6d4] space-y-6">
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-gray-900">Acessar Painel</h3>
                <p className="text-xs text-gray-500">Insira suas credenciais corporativas para obter autorização de operação.</p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Usuário ou E-mail corporativo</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-gray-400">
                      <Users size={16} />
                    </span>
                    <input 
                      type="text"
                      required
                      placeholder="Usuário ou e-mail"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      className="w-full bg-[#f3f3fb] border border-[#c3c6d4] focus:border-[#003178] focus:bg-white focus:ring-1 focus:ring-[#003178] rounded-xl pl-10 pr-4 py-2.5 text-xs transition-all outline-none animate-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-gray-700">Senha administrativa</label>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-gray-400">
                      <Lock size={16} />
                    </span>
                    <input 
                      type="password"
                      required
                      placeholder="••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full bg-[#f3f3fb] border border-[#c3c6d4] focus:border-[#003178] focus:bg-white focus:ring-1 focus:ring-[#003178] rounded-xl pl-10 pr-4 py-2.5 text-xs transition-all outline-none animate-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                  <button 
                    type="submit"
                    className="w-full bg-[#003178] text-white hover:opacity-95 active:scale-[0.99] font-bold py-3 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-md shadow-[#003178]/10"
                  >
                    <LogIn size={16} /> Entrar
                  </button>

                  <button 
                    type="button"
                    onClick={handleGuestLogin}
                    className="w-full bg-white text-[#003178] border-2 border-[#003178] hover:bg-[#cfe6f2]/20 active:scale-[0.99] font-bold py-3 px-4 rounded-xl text-xs transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Eye size={16} /> Olhar Estoque
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Bottom Footer Company Link */}
          <div className="w-full max-w-5xl text-center py-4 border-t border-[#c3c6d4]/30 mt-8 z-10 flex flex-col sm:flex-row items-center justify-between text-xs text-[#0f2139]/60 font-semibold gap-2 animate-fade-in">
            <div>
              &copy; {new Date().getFullYear()} GIRA BEBEDOUROS. Todos os direitos reservados.
            </div>
            <div>
              <a 
                href="https://girabebedouros.com.br" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-[#003178] hover:underline flex items-center gap-1 font-extrabold"
              >
                girabebedouros.com.br
              </a>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Corporate Header */}
          <header className="sticky top-0 z-40 bg-[#faf8ff] border-b border-[#c3c6d4] px-4 sm:px-6 md:px-10 h-16 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3">
              <div className="bg-[#003178] text-[#ffffff] p-2 rounded-xl flex items-center justify-center">
                <Package size={22} />
              </div>
              <div>
                <h1 className="font-bold text-lg sm:text-xl text-[#003178] tracking-tight flex items-center gap-2">
                  Gira Controle <span className="hidden sm:inline text-xs font-semibold px-2 py-0.5 bg-[#cfe6f2] text-[#071e27] rounded-md">V2.4</span>
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-4 animate-fade-in">
              <button className="relative p-2 text-[#434652] hover:bg-[#ededf5] rounded-full transition-all">
                <Bell size={20} />
                <span className="absolute top-1 right-1 w-2 h-2 bg-[#ba1a1a] rounded-full"></span>
              </button>
              <div className="w-px h-6 bg-[#c3c6d4]"></div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <img 
                    src={currentUser.avatar} 
                    alt={currentUser.name}
                    width={34}
                    height={34}
                    className="rounded-full object-cover border border-[#c3c6d4] w-8 h-8"
                    referrerPolicy="no-referrer"
                  />
                  <div className="hidden md:block text-left">
                    <p className="text-xs font-bold leading-none">{currentUser.name}</p>
                    <p className="text-[10px] text-[#434652]">{currentUser.role}</p>
                  </div>
                </div>

                <button 
                  onClick={handleLogout}
                  className="p-1 px-2.5 rounded-lg border border-[#c3c6d4] text-[#ba1a1a] bg-[#ffdad6]/20 hover:bg-[#ffdad6]/60 transition-all text-xs font-bold flex items-center gap-1 shrink-0"
                  title="Sair do Sistema"
                >
                  <LogOut size={13} />
                  <span className="hidden sm:inline">Sair</span>
                </button>
              </div>
            </div>
          </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-8">
        
        {/* TAB RENDERING PANEL */}
        
        {/* 1. DASHBOARD OVERVIEW VIEW */}
        {effectiveTab === 'dashboard' && (
          <div className="space-y-6">
            
            {/* Welcome banner and header CTA */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl border border-[#c3c6d4]">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1a1b21]">Visão Geral do Estoque</h2>
                <p className="text-[#434652] mt-1 text-sm sm:text-base">Bem-vindo de volta, <span className="font-bold text-[#003178]">{userProfile.name}</span>. Todos os sistemas estão operacionais.</p>
              </div>
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <button 
                  onClick={() => {
                    setSaleProductId('');
                    setSaleQuantity(1);
                    setShowNewSaleModal(true);
                  }}
                  className="flex-1 sm:flex-initial bg-[#003178] text-[#ffffff] font-semibold px-4 py-2.5 rounded-xl hover:opacity-95 transition-all flex items-center justify-center gap-2 shadow-sm text-xs sm:text-sm"
                >
                  <ArrowLeftRight size={16} /> Registrar Saída
                </button>
                <button 
                  onClick={() => {
                    setSelectedProductId('');
                    setAddedQuantity(1);
                    setAddStockMode('existing');
                    setShowAddStockModal(true);
                  }}
                  className="flex-1 sm:flex-initial border border-[#003178] text-[#003178] hover:bg-[#cfe6f2]/30 font-semibold px-4 py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 text-xs sm:text-sm"
                >
                  <Package size={16} /> Adicionar Estoque
                </button>
              </div>
            </div>

            {/* Metrics Grid Bento-Style */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Metric 1: Total Items */}
              <div className="bg-white border border-[#c3c6d4] p-5 rounded-2xl flex flex-col justify-between h-32 hover:border-[#003178]/50 transition-all">
                <div className="flex justify-between items-start">
                  <span className="text-[#434652] font-semibold text-xs tracking-wider uppercase">Unidades Totais</span>
                  <div className="p-2 bg-[#d9e2ff] text-[#003178] rounded-xl"><Package size={16} /></div>
                </div>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-3xl font-bold tracking-tight">{totalItemsCount.toLocaleString('pt-BR')}</span>
                  <span className="bg-[#cfe6f2] text-[#071e27] px-2 py-0.5 rounded text-[10px] font-bold">+12%</span>
                </div>
              </div>

              {/* Metric 2: Low Stock alerts */}
              <div className="bg-white border border-[#c3c6d4] p-5 rounded-2xl flex flex-col justify-between h-32 hover:border-[#ba1a1a]/50 transition-all">
                <div className="flex justify-between items-start">
                  <span className="text-[#434652] font-semibold text-xs tracking-wider uppercase">Estoque Alerta</span>
                  <div className={`p-2 rounded-xl ${lowStockAlertsCount > 0 ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-green-100 text-[#155724]'}`}>
                    <AlertTriangle size={16} />
                  </div>
                </div>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className={`text-3xl font-bold tracking-tight ${lowStockAlertsCount > 0 ? 'text-[#ba1a1a]' : 'text-green-700'}`}>
                    {lowStockAlertsCount}
                  </span>
                  <span className="text-xs text-[#434652]">itens abaixo do mínimo</span>
                </div>
              </div>

              {/* Metric 3: Active Item types */}
              <div className="bg-white border border-[#c3c6d4] p-5 rounded-2xl flex flex-col justify-between h-32 hover:border-[#003178]/50 transition-all">
                <div className="flex justify-between items-start">
                  <span className="text-[#434652] font-semibold text-xs tracking-wider uppercase">Tipos de Itens</span>
                  <div className="p-2 bg-yellow-100 text-yellow-800 rounded-xl"><Layers size={16} /></div>
                </div>
                <div className="flex items-baseline mt-2">
                  <span className="text-xl sm:text-2xl font-bold tracking-tight truncate">
                    {products.length} catalogados
                  </span>
                </div>
              </div>

              {/* Metric 4: Warehouse Health */}
              <div className="bg-[#003178] text-white p-5 rounded-2xl flex flex-col justify-between h-32 relative overflow-hidden">
                <div className="flex justify-between items-start relative z-10">
                  <span className="text-white/80 font-semibold text-xs tracking-wider uppercase">Armazém</span>
                  <Warehouse size={16} className="text-white/80" />
                </div>
                <div className="relative z-10 mt-2">
                  <span className="text-lg font-bold">100% Ativo</span>
                  <p className="text-[11px] text-white/80 mt-1">Conectado a SQLite Local</p>
                </div>
                <div className="absolute -right-4 -bottom-4 text-white/5 pointer-events-none">
                  <CheckCircle size={100} />
                </div>
              </div>

            </div>

            {/* Charts & Top Movements Section */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* Trends Bar Chart Card */}
              <div className="lg:col-span-8 bg-white border border-[#c3c6d4] rounded-2xl p-6 space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-lg text-[#1a1b21] flex items-center gap-2">
                      <TrendingUp size={18} className="text-[#003178]" /> Níveis de Estoque por Categoria
                    </h3>
                    <p className="text-xs text-[#434652]">Principais grupos de materiais em unidades</p>
                  </div>
                  <select className="bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none">
                    <option>Tempo Real</option>
                    <option>Mensal</option>
                  </select>
                </div>

                {/* Styled CSS/SVG Bar Chart */}
                <div className="h-60 flex items-end justify-between gap-3 pt-6 border-b border-[#c3c6d4] pb-2">
                  {categoryChartStats.length > 0 ? (
                    categoryChartStats.map((item, idx) => {
                      const pct = Math.max(12, Math.min(100, (item.stock / maxChartStock) * 100));
                      return (
                        <div key={item.category} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                          {/* Tooltip */}
                          <div className="absolute bottom-full mb-1 bg-[#1a1b21] text-white text-[10px] px-2 py-1 rounded shadow-md opacity-0 group-hover:opacity-100 transition-all translate-y-1 group-hover:translate-y-0 whitespace-nowrap z-20">
                            {item.stock} un
                          </div>
                          {/* Bar */}
                          <div 
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-lg transition-all duration-500 relative ${
                              idx === 0 ? 'bg-[#003178] hover:bg-[#0d47a1]' : 'bg-[#cfe6f2] hover:bg-[#b0c6ff]'
                            }`}
                          ></div>
                          <span className="text-[10px] text-[#434652] mt-2 font-semibold tracking-tight text-center truncate max-w-full block">
                            {item.category}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#434652]">
                      Sem dados de estoque para exibir.
                    </div>
                  )}
                </div>
              </div>

              {/* Top Movements list */}
              <div className="lg:col-span-4 bg-white border border-[#c3c6d4] rounded-2xl p-6 space-y-4">
                <div className="flex justify-between items-center border-b border-[#f0f0f8] pb-3">
                  <h3 className="font-bold text-lg text-[#1a1b21]">Últimas Saídas</h3>
                  <span className="text-xs text-[#003178] font-bold">Saídas</span>
                </div>

                <div className="divide-y divide-[#ededf5] space-y-3 pt-1">
                  {transactions.filter(t => t.type === 'saída').slice(0, 3).map((tx, idx) => {
                    const prod = products.find(p => p.id === tx.productId || p.sku === tx.sku);
                    return (
                      <div key={tx.id || idx} className="flex items-center gap-3 pt-3 first:pt-0">
                        {prod ? (
                          <GenericProductImage category={prod.category} name={prod.name} size="sm" />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-[#e2e2ea] flex items-center justify-center text-xs font-semibold flex-shrink-0">
                            N/A
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-xs truncate">{tx.productName}</p>
                          <p className="text-[10px] text-[#434652] font-medium leading-none">{tx.location || 'Circulação'}</p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-mono text-xs font-bold text-[#ba1a1a]">{tx.quantity} un</p>
                          <p className="text-[9px] text-[#434652] leading-none">{tx.date}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button 
                  onClick={() => {
                    setTransTypeFilter('Saídas');
                    setActiveTab('transações');
                  }}
                  className="w-full text-center text-xs font-bold text-[#003178] hover:underline pt-2"
                >
                  Ver Painel de Saídas
                </button>
              </div>

            </div>

            {/* Recent activities section (Dashboard) */}
            <div className="bg-white border border-[#c3c6d4] rounded-2xl overflow-hidden shadow-sm">
              <div className="p-5 border-b border-[#c3c6d4] flex justify-between items-center">
                <h3 className="font-bold text-lg">Log Recente de Movimentações</h3>
                <span className="text-xs font-mono text-[#434652]">Atividade ao vivo</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-[#f3f3fb] text-[#434652] text-xs font-bold uppercase tracking-wider border-b border-[#c3c6d4]">
                      <th className="px-6 py-3">Data/Hora</th>
                      <th className="px-6 py-3">Produto</th>
                      <th className="px-6 py-3">Operação</th>
                      <th className="px-6 py-3 text-right">Quantidade</th>
                      <th className="px-6 py-3">Operador</th>
                      <th className="px-6 py-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ededf5]">
                    {transactions.slice(0, 4).map((t) => (
                      <tr key={t.id} className="hover:bg-[#f3f3fb]/40 transition-colors text-xs">
                        <td className="px-6 py-3.5">
                          <span className="font-bold">{t.date}</span>
                          <span className="text-[10px] text-[#434652] ml-2 font-mono bg-[#e8e7f0] px-1 rounded">{t.time}</span>
                        </td>
                        <td className="px-6 py-3.5 font-bold text-[#003178]">{t.productName}</td>
                        <td className="px-6 py-3.5">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            t.type === 'entrada' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {t.type === 'entrada' ? 'Entrada / Stock In' : 'Saída / Stock Out'}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-right font-mono font-bold text-sm">
                          {t.quantity > 0 ? `+${t.quantity}` : t.quantity} un
                        </td>
                        <td className="px-6 py-3.5 text-[#434652]">{t.user}</td>
                        <td className="px-6 py-3.5 text-center">
                          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                            t.status === 'Completed' ? 'bg-[#cfe6f2] text-[#071e27]' : t.status === 'Pending' ? 'bg-yellow-100 text-yellow-800' : 'bg-[#ffdad6] text-[#ba1a1a]'
                          }`}>
                            {t.status === 'Completed' ? 'Concluído' : t.status === 'Pending' ? 'Pendente' : 'Revisão'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="bg-[#f3f3fb] p-3 text-center border-t border-[#c3c6d4]">
                <button 
                  onClick={() => setActiveTab('transações')}
                  className="text-[#003178] hover:underline font-bold text-xs"
                >
                  Ver Relatório Geral de Atividades
                </button>
              </div>
            </div>

          </div>
        )}

        {/* 2. ESTOQUE (INVENTORY LIST) VIEW */}
        {effectiveTab === 'estoque' && (
          <div className="space-y-6">
            
            {/* Search bar and categories filter controls header */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              
              <div className="md:col-span-6 flex gap-2">
                <div className="relative flex-1">
                  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#737783]" />
                  <input 
                    type="text" 
                    value={stockSearch}
                    onChange={(e) => {
                      setStockSearch(e.target.value);
                      setStockPage(1);
                    }}
                    placeholder="Buscar produtos por nome..."
                    className="w-full bg-white border border-[#c3c6d4] rounded-xl pl-12 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#003178]/50"
                  />
                </div>
                <button 
                  onClick={() => {
                    setStockPage(1);
                    triggerToast(`Busca executada para: "${stockSearch || 'Todos os itens'}"`);
                  }}
                  className="bg-[#003178] text-white hover:opacity-90 active:scale-98 font-bold px-5 py-3 rounded-xl text-xs transition-all flex items-center gap-1.5 shadow-sm shrink-0"
                >
                  <Search size={15} /> Buscar
                </button>
              </div>

              <div className="md:col-span-6 flex gap-3">
                <div className="relative flex-1">
                  <select 
                    value={stockCategoryFilter}
                    onChange={(e) => {
                      setStockCategoryFilter(e.target.value);
                      setStockPage(1);
                    }}
                    className="w-full bg-white border border-[#c3c6d4] rounded-xl px-4 py-3 text-sm focus:outline-none appearance-none"
                  >
                    <option>Todas</option>
                    {categories.map(cat => <option key={cat}>{cat}</option>)}
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[#737783]" size={16} />
                </div>

                {!currentUser?.isGuest && (
                  <button 
                    onClick={() => {
                      setNewProdName('');
                      setNewProdCategory(categories[0] || '');
                      setNewProdMinStock(15);
                      setAddedQuantity(1);
                      setAddStockMode('new');
                      setShowAddStockModal(true);
                    }}
                    className="bg-[#003178] text-white font-semibold rounded-xl px-5 hover:opacity-95 transition-all flex items-center gap-2"
                  >
                    <Plus size={18} /> Novo Item
                  </button>
                )}
              </div>

            </div>

            {/* Quick stats mini ribbon */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl text-center">
                <p className="text-[10px] text-[#434652] uppercase font-bold tracking-wider">Grupos Exibidos</p>
                <p className="text-xl font-bold mt-1">{groupedProducts.length}</p>
              </div>
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl text-center">
                <p className="text-[10px] text-[#434652] uppercase font-bold tracking-wider">Total de Itens Físicos</p>
                <p className="text-xl font-bold mt-1 text-[#003178]">{totalItemsCount}</p>
              </div>
              <div className="bg-[#ffdad6] border border-[#ffdad6] p-4 rounded-xl text-center text-[#ba1a1a]">
                <p className="text-[10px] text-[#ba1a1a] uppercase font-bold tracking-wider">Estoque Crítico</p>
                <p className="text-xl font-bold mt-1">{lowStockAlertsCount}</p>
              </div>
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl text-center">
                <p className="text-[10px] text-[#434652] uppercase font-bold tracking-wider">Categorias Ativas</p>
                <p className="text-xl font-bold mt-1 text-[#003178]">{categories.length}</p>
              </div>
            </div>

            {/* Catalog Grid View */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              
              {paginatedGroupedProducts.length > 0 ? (
                paginatedGroupedProducts.map(g => {
                  const isLow = g.isLowStock;
                  const isSingle = g.items.length === 1;
                  const firstItem = g.items[0];

                  return (
                    <div 
                      key={g.id}
                      className={`bg-white border ${isLow ? 'border-[#ba1a1a]/40 bg-[#ffdad6]/5 shadow-[#ba1a1a]/5' : 'border-[#c3c6d4]'} rounded-2xl overflow-hidden p-4 flex flex-col justify-between hover:shadow-md transition-all min-h-[17rem] h-auto group`}
                    >
                      <div>
                        <div className="flex gap-4">
                          <GenericProductImage category={g.category} name={g.displayName} />
                          <div className="min-w-0 flex-1">
                            <span className="text-[10px] text-[#00429c] bg-[#d9e2ff] font-bold px-2.5 py-[3px] rounded-full inline-block mb-1.5 uppercase">
                              {g.category}
                            </span>
                            <h4 className="font-bold text-sm text-[#1a1b21] leading-tight" title={g.displayName}>{g.displayName}</h4>
                            
                            {isSingle ? (
                              <>
                                <p className="text-[10px] text-gray-500 mt-1">Item Individual</p>
                              </>
                            ) : (
                              <p className="text-[10px] bg-[#f3f3fb] text-[#003178] border border-[#c3c6d4]/40 px-2 py-0.5 rounded-md inline-block font-semibold mt-1.5">
                                Grupo com {g.items.length} variantes
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Sub-items / Variants List */}
                        {!isSingle && (
                          <div className="mt-4 border-t border-[#ededf5] pt-3 space-y-2 max-h-36 overflow-y-auto pr-1">
                            <p className="text-[10px] text-[#434652] font-semibold uppercase tracking-wider">Variantes de Especificação:</p>
                            {g.items.map(item => {
                              const isItemLow = item.stock <= item.minStock;
                              let variantLabel = item.name.trim();
                              if (variantLabel.toUpperCase().startsWith(g.displayName.toUpperCase())) {
                                variantLabel = variantLabel.substring(g.displayName.length).trim();
                              }
                              if (!variantLabel) variantLabel = "Padrão";

                              return (
                                <div key={item.id} className="flex justify-between items-center text-xs bg-[#f8f9fc] p-1.5 rounded-lg border border-[#c3c6d4]/20 hover:border-[#003178]/20 transition-all">
                                  <span className="text-[#1a1b21] font-medium truncate max-w-[170px]" title={item.name}>
                                    {variantLabel}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className={`font-mono font-extrabold text-xs px-2 py-0.5 rounded ${isItemLow ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-[#cfe6f2] text-[#071e27]'}`}>
                                      {item.stock} un
                                    </span>
                                    {!currentUser?.isGuest && (
                                      <div className="flex gap-1">
                                        <button 
                                          onClick={() => setShowEditProductModal(item)}
                                          className="bg-white hover:bg-[#cfe6f2] text-[#003178] border border-[#c3c6d4] p-1 rounded-md transition-all shadow-xs"
                                          title="Editar"
                                        >
                                          <Pencil size={11} />
                                        </button>
                                        <button 
                                          onClick={() => handleDeleteProduct(item.id)}
                                          className="bg-white hover:bg-[#ffdad6] text-[#ba1a1a] border border-[#c3c6d4] p-1 rounded-md transition-all shadow-xs"
                                          title="Excluir"
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Global Stock Status Card Footers */}
                      <div className="mt-4 space-y-3">
                        <div className="bg-[#f3f3fb] rounded-xl p-3 flex justify-between items-center">
                          <div>
                            <p className="text-[10px] text-[#434652] font-semibold">Estoque Total</p>
                            <p className={`text-lg font-mono font-bold mt-0.5 ${isLow ? 'text-[#ba1a1a]' : 'text-gray-900'}`}>
                              {g.totalStock} un
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] text-[#434652] font-semibold">Status de Estoque</p>
                            <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 uppercase ${
                              isLow ? 'bg-[#ffdad6] text-[#ba1a1a]' : 'bg-[#cfe6f2] text-[#071e27]'
                            }`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${isLow ? 'bg-[#ba1a1a]' : 'bg-[#2b5bb5]'}`}></span>
                              {isLow ? 'BAIXO ESTOQUE' : 'NÍVEL SEGURO'}
                            </span>
                          </div>
                        </div>

                        {isSingle && (
                          <div className="flex items-center justify-between border-t border-[#ededf5] pt-3">
                            <span className="text-[10px] text-[#434652]">Mínimo: <b className="font-mono">{firstItem.minStock} un</b></span>
                            {!currentUser?.isGuest && (
                              <div className="flex items-center gap-1.5 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => setShowEditProductModal(firstItem)}
                                  className="bg-[#cfe6f2] text-[#071e27] hover:bg-[#b4cad6] p-1.5 rounded-lg transition-all"
                                  title="Editar produto"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button 
                                  onClick={() => handleDeleteProduct(firstItem.id)}
                                  className="bg-[#ffdad6] text-[#ba1a1a] hover:bg-[#ffdad6]/80 p-1.5 rounded-lg transition-all"
                                  title="Remover produto"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                    </div>
                  );
                })
              ) : (
                <div className="col-span-full py-16 text-center text-[#434652]">
                  Nenhum produto atendeu aos critérios de pesquisa.
                </div>
              )}

            </div>

            {/* Pagination Stock controllers */}
            {totalStockPages > 1 && (
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl flex items-center justify-between mt-4">
                <span className="text-xs text-[#434652]">
                  Exibindo página <b>{stockPage}</b> de {totalStockPages} ({groupedProducts.length} grupos de materiais)
                </span>
                <div className="flex gap-1.5">
                  <button 
                    disabled={stockPage === 1}
                    onClick={() => setStockPage(prev => Math.max(1, prev - 1))}
                    className="p-1.5 border border-[#c3c6d4] rounded-lg hover:bg-[#f3f3fb] disabled:opacity-50 transition-all"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {Array.from({ length: totalStockPages }).map((_, i) => (
                    <button 
                      key={i}
                      onClick={() => setStockPage(i + 1)}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold ${
                        stockPage === i + 1 ? 'bg-[#003178] text-white' : 'border border-[#c3c6d4] hover:bg-[#f3f3fb]'
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button 
                    disabled={stockPage === totalStockPages}
                    onClick={() => setStockPage(prev => Math.min(totalStockPages, prev + 1))}
                    className="p-1.5 border border-[#c3c6d4] rounded-lg hover:bg-[#f3f3fb] disabled:opacity-50 transition-all"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

        {/* Levantamento Model (Inventory Survey & Physical Audit Sheet) */}
        {effectiveTab === 'levantamento' && (
          <div className="space-y-6 animate-fade-in">
            {/* Header controls for Levantamento */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#c3c6d4]">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#003178] flex items-center gap-2">
                  <ClipboardCheck size={28} className="text-[#003178]" />
                  Levantamento de Estoque
                </h2>
                <p className="text-[#434652] mt-1 text-xs sm:text-sm">
                  Espelho operacional para auditoria física de itens e conciliação direta com o sistema de estoque.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button 
                  onClick={() => {
                    const printWindow = window.open('', '_blank');
                    if (!printWindow) {
                      triggerToast('Por favor, permita pop-ups para imprimir a ficha de levantamento.', 'warning');
                      return;
                    }
                    let rows = '';
                    products.forEach(p => {
                      rows += `
                        <tr>
                          <td>${p.sku}</td>
                          <td style="font-weight: bold;">${p.name}</td>
                          <td>${p.category}</td>
                          <td style="text-align: center; font-weight: bold; font-family: monospace;">${p.stock} un</td>
                          <td style="border: 2px solid #000; width: 120px;"></td>
                          <td style="border: 1px solid #c2c2c2; width: 150px;"></td>
                        </tr>
                      `;
                    });
                    const doc = `
                      <!DOCTYPE html>
                      <html>
                      <head>
                        <title>Gira Bebedouros - Ficha de Levantamento Físico</title>
                        <meta charset="utf-8" />
                        <style>
                          body { font-family: system-ui, sans-serif; padding: 20px; }
                          h1 { color: #003178; margin-bottom: 5px; font-size: 20px; }
                          table { width: 100%; border-collapse: collapse; margin-top: 15px; font-size: 11px; }
                          th { background-color: #f2f2f2; border: 1px solid #ccc; padding: 8px; text-align: left; }
                          td { border: 1px solid #ccc; padding: 8px; }
                          .footer { margin-top: 30px; font-size: 10px; color: #666; text-align: center; }
                        </style>
                      </head>
                      <body onload="window.print()">
                        <h1 style="margin: 0;">Gira Bebedouros - Ficha de Levantamento Operacional</h1>
                        <p style="font-size: 11px; margin: 5px 0 15px 0;">
                          Instruções: Percorra os almoxarifados contando fisicamente as unidades de cada item listado abaixo. Anote as quantidades observadas na coluna "Qtd Física".
                        </p>
                        <p style="font-size: 10px;"><b>Data:</b> ____/____/2026 | <b>Auditor Responsável:</b> _____________________________</p>
                        <table>
                          <thead>
                            <tr>
                              <th>SKU</th>
                              <th>Item de Material</th>
                              <th>Categoria</th>
                              <th style="text-align: center;">Estoque Sistema</th>
                              <th style="background-color: #ffd;">Qtd Física</th>
                              <th>Observações do Auditor</th>
                            </tr>
                          </thead>
                          <tbody>
                            ${rows}
                          </tbody>
                        </table>
                        <div class="footer">Gira Controle Permanente - Documento impresso eletronicamente para fins de auditoria interna.</div>
                      </body>
                      </html>
                    `;
                    printWindow.document.open();
                    printWindow.document.write(doc);
                    printWindow.document.close();
                    triggerToast('Ficha de levantamento aberta para impressão!');
                  }}
                  className="bg-[#003178] text-[#ffffff] font-semibold px-4 py-2.5 rounded-xl hover:opacity-95 transition-all flex items-center justify-center gap-2 text-xs cursor-pointer"
                >
                  <Printer size={15} /> Imprimir Ficha de Campo
                </button>

                <button 
                  onClick={() => {
                    const resetCounts: Record<string, number> = {};
                    products.forEach(p => {
                      resetCounts[p.id] = p.stock;
                    });
                    setPhysicalCounts(resetCounts);
                    setAuditedItems({});
                    setInventoryAdjustNotes({});
                    triggerToast('Campos de contagem física redefinidos para os valores de sistema.');
                  }}
                  className="border border-[#c3c6d4] text-[#434652] hover:bg-[#f3f3fb] font-semibold px-4 py-2.5 rounded-xl transition-all flex items-center justify-center gap-2 text-xs cursor-pointer"
                >
                  <RefreshCw size={15} /> Redefinir Contagens
                </button>
              </div>
            </div>

            {/* Levantamento Overview Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl text-center">
                <p className="text-[10px] text-[#434652] uppercase font-bold tracking-wider">Itens Totais do Catálogo</p>
                <p className="text-xl font-bold mt-1 text-[#003178]">{products.length}</p>
              </div>
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl text-center">
                <p className="text-[10px] text-[#434652] uppercase font-bold tracking-wider">Divergências Observadas</p>
                <p className={`text-xl font-bold mt-1 ${
                  products.filter(p => (physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock) !== p.stock).length > 0 
                  ? 'text-amber-600 font-extrabold animate-pulse' 
                  : 'text-green-700'
                }`}>
                  {products.filter(p => (physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock) !== p.stock).length} itens
                </p>
              </div>
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl text-center">
                <p className="text-[10px] text-[#434652] uppercase font-bold tracking-wider">Itens Verificados</p>
                <p className="text-xl font-bold mt-1 text-green-700">{Object.keys(auditedItems).filter(k => auditedItems[k]).length} un</p>
              </div>
              <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl text-center">
                <p className="text-[10px] text-[#434652] uppercase font-bold tracking-wider">Progresso da Contagem</p>
                <p className="text-xl font-bold mt-1 text-[#003178]">
                  {products.length > 0 ? Math.round((Object.keys(auditedItems).filter(k => auditedItems[k]).length / products.length) * 100) : 0}%
                </p>
              </div>
            </div>

            {/* Quick Actions and Search Panel */}
            <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                
                {/* Search Item */}
                <div className="md:col-span-5 relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737783]" />
                  <input 
                    type="text" 
                    value={levantamentoSearch}
                    onChange={(e) => setLevantamentoSearch(e.target.value)}
                    placeholder="Filtrar por nome ou SKU..."
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#003178]"
                  />
                </div>

                {/* Category Select Filter */}
                <div className="md:col-span-3 relative">
                  <select 
                    value={levantamentoCategoryFilter}
                    onChange={(e) => setLevantamentoCategoryFilter(e.target.value)}
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:outline-none appearance-none"
                  >
                    <option>Todas</option>
                    {categories.map(cat => <option key={cat}>{cat}</option>)}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[#737783]" size={14} />
                </div>

                {/* Discrepancy Status Filter */}
                <div className="md:col-span-4 relative">
                  <select 
                    value={levantamentoFilterDiscrepancy}
                    onChange={(e) => setLevantamentoFilterDiscrepancy(e.target.value as any)}
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:outline-none appearance-none"
                  >
                    <option value="todos">Todas as Linhas de Material</option>
                    <option value="divergencias">Apenas Divergências (Sistema ≠ Contagem Física)</option>
                    <option value="conciliados">Apenas Conciliados (Perfeito / Sem divergência)</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-[#737783]" size={14} />
                </div>
              </div>
            </div>

            {/* Interactive Tabular Spreadsheet Grid */}
            <div className="bg-white border border-[#c3c6d4] rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[800px]">
                  <thead>
                    <tr className="bg-[#f3f3fb] text-[#434652] text-xs font-bold uppercase tracking-wider border-b border-[#c3c6d4]">
                      <th className="px-6 py-3" style={{ width: '45%' }}>Item de Material / SKU</th>
                      <th className="px-6 py-3 text-center" style={{ width: '15%' }}>Saldo Sistema</th>
                      <th className="px-6 py-3 text-center" style={{ width: '20%' }}>Contagem Física</th>
                      <th className="px-6 py-3 text-center" style={{ width: '20%' }}>Resultado & Observação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ededf5]">
                    {filteredLevantamentoProducts.length > 0 ? (
                      filteredLevantamentoProducts.map((p) => {
                        const countVal = physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock;
                        const hasDivergencia = countVal !== p.stock;
                        const isVerified = auditedItems[p.id] || false;
                        const differenceVal = countVal - p.stock;

                        return (
                          <tr 
                            key={p.id} 
                            className={`transition-colors text-xs ${
                              isVerified 
                                ? 'bg-green-50/40 hover:bg-green-50/60' 
                                : hasDivergencia 
                                ? 'bg-amber-50/30 hover:bg-amber-50/50' 
                                : 'hover:bg-[#f3f3fb]/40'
                            }`}
                          >
                            {/* Material & SKU Details */}
                            <td className="px-6 py-3.5">
                              <div className="flex items-center gap-3">
                                <GenericProductImage category={p.category} name={p.name} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-gray-900 leading-tight">{p.name}</span>
                                    {isVerified && (
                                      <span className="bg-green-100 text-green-700 font-extrabold px-1.5 py-0.5 rounded text-[8px] flex items-center gap-0.5 shadow-3xs">
                                        <Check size={10} strokeWidth={3} /> VERIFICADO
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-500 font-mono">
                                    <span>SKU: {p.sku}</span>
                                    <span>•</span>
                                    <span className="uppercase text-[#003178] font-bold">{p.category}</span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* System Stock Quantity */}
                            <td className="px-6 py-3.5 text-center font-mono text-sm font-bold text-gray-800">
                              {p.stock} un
                            </td>

                            {/* Practical Numerical Input to Audit Custom Quantities */}
                            <td className="px-6 py-3.5">
                              <div className="flex items-center justify-center gap-2">
                                <button 
                                  type="button"
                                  onClick={() => {
                                    setPhysicalCounts(prev => ({
                                      ...prev,
                                      [p.id]: Math.max(0, countVal - 1)
                                    }));
                                  }}
                                  className="w-7 h-7 bg-white hover:bg-slate-100 border border-slate-300 rounded text-gray-800 flex items-center justify-center font-bold text-sm select-none transition-colors cursor-pointer"
                                >
                                  -
                                </button>
                                
                                <input 
                                  type="number" 
                                  min="0"
                                  value={countVal}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    setPhysicalCounts(prev => ({
                                      ...prev,
                                      [p.id]: isNaN(val) ? 0 : Math.max(0, val)
                                    }));
                                  }}
                                  className="w-16 h-8 text-center bg-white border border-[#c3c6d4] focus:border-[#003178] focus:ring-1 focus:ring-[#003178] rounded-md font-mono text-xs font-bold shrink-0"
                                />

                                <button 
                                  type="button"
                                  onClick={() => {
                                    setPhysicalCounts(prev => ({
                                      ...prev,
                                      [p.id]: countVal + 1
                                    }));
                                  }}
                                  className="w-7 h-7 bg-white hover:bg-slate-100 border border-slate-300 rounded text-gray-800 flex items-center justify-center font-bold text-sm select-none transition-colors cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </td>

                            {/* Interactive Audit Flag & Observation row input */}
                            <td className="px-6 py-3.5 space-y-2">
                              {/* Audit status badge indicator */}
                              <div className="flex items-center justify-between">
                                {differenceVal === 0 ? (
                                  <span className="bg-green-100 text-green-800 border border-green-200 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                    <CheckCircle size={12} className="text-green-700" /> Sem desvio
                                  </span>
                                ) : differenceVal > 0 ? (
                                  <span className="bg-indigo-100 text-indigo-800 border border-indigo-200 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                    <Plus size={12} className="text-indigo-700" /> Sobrando +{differenceVal} un
                                  </span>
                                ) : (
                                  <span className="bg-red-100 text-red-800 border border-red-200 text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                    <AlertTriangle size={12} className="text-red-700 animate-pulse" /> Faltando {differenceVal} un
                                  </span>
                                )}

                                {/* Mark individual item verified checkbox tracker */}
                                <button 
                                  type="button"
                                  onClick={() => {
                                    setAuditedItems(prev => ({
                                      ...prev,
                                      [p.id]: !prev[p.id]
                                    }));
                                  }}
                                  className={`p-1 border rounded transition-all shrink-0 cursor-pointer ${
                                    isVerified 
                                      ? 'bg-green-600 border-green-700 text-white' 
                                      : 'bg-white border-slate-300 hover:bg-slate-50 text-transparent hover:text-slate-300'
                                  }`}
                                  title={isVerified ? 'Desmarcar verificação' : 'Confirmar e marcar como auditado'}
                                >
                                  <Check size={14} strokeWidth={3} className="shrink-0" />
                                </button>
                              </div>

                              {/* Explanatory note text box for operator */}
                              <input 
                                type="text"
                                value={inventoryAdjustNotes[p.id] || ''}
                                onChange={(e) => {
                                  setInventoryAdjustNotes(prev => ({
                                    ...prev,
                                    [p.id]: e.target.value
                                  }));
                                }}
                                placeholder="Nota de desvio (e.g., avaria, sobra...)"
                                className="w-full bg-[#f8f9fc] hover:bg-white focus:bg-white border border-[#c3c6d4]/60 focus:border-[#003178] rounded px-2 py-1 text-[10px]"
                              />
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-16 text-center text-[#434652] text-xs">
                          Nenhum material cadastrado atendeu aos filtros selecionados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Submit Sync Inventory Adjustment Button */}
              {!currentUser?.isGuest && products.filter(p => (physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock) !== p.stock).length > 0 && (
                <div className="bg-slate-50 p-6 border-t border-[#c3c6d4] flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-xs text-gray-500 max-w-xl text-center sm:text-left leading-relaxed">
                    <b>Aviso de Sincronização:</b> Ao clicar no botão ao lado, o saldo de sistema dos itens divergentes será imediatamente reajustado para coincidir com as contagens físicas atuais. Operações corretivas de Entrada/Saída serão salvas no diário de movimentações de forma automática.
                  </div>
                  <button 
                    type="button"
                    onClick={() => {
                      if (confirm('Tem certeza de que deseja atualizar o saldo em estoque de todos os itens divergentes de acordo com a sua contagem física? Esta ação gerará relatórios de transação corretivos.')) {
                        const updatedProducts = products.map(p => {
                          const counted = physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock;
                          return { ...p, stock: counted };
                        });

                        const now = new Date();
                        const formattedDate = now.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
                        const formattedTime = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                        
                        const newTxs: Transaction[] = [];

                        products.forEach(p => {
                          const counted = physicalCounts[p.id] !== undefined ? physicalCounts[p.id] : p.stock;
                          const difference = counted - p.stock;
                          if (difference !== 0) {
                            const note = inventoryAdjustNotes[p.id] ? ` (${inventoryAdjustNotes[p.id]})` : '';
                            newTxs.push({
                              id: generateTxId('tx_aud_'),
                              productId: p.id,
                              productName: p.name,
                              sku: p.sku,
                              type: difference > 0 ? 'entrada' : 'saída',
                              quantity: difference,
                              user: currentUser.name,
                              location: `Ajuste de Inventário${note}`,
                              date: formattedDate,
                              time: formattedTime,
                              status: 'Completed'
                            });
                          }
                        });

                        updateProductList(updatedProducts);
                        updateTransactionList([...newTxs, ...transactions]);
                        
                        // Clear verifications as they have been synchronized
                        setAuditedItems({});
                        setInventoryAdjustNotes({});
                        triggerToast('Estoque conciliado e histórico de movimentações atualizado com sucesso!');
                      }
                    }}
                    className="w-full sm:w-auto bg-[#ba1a1a] text-white hover:opacity-95 font-bold px-6 py-3 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider shrink-0 cursor-pointer"
                  >
                    <Check size={16} strokeWidth={2.5} /> Sincronizar Estoque Físico
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. LOG DE TRANSAÇÕES (TRANSACTIONS HISTORY & FILTER) VIEW */}
        {effectiveTab === 'transações' && (
          <div className="space-y-6">
            
            {/* Filter headers matching original design */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-bold tracking-tight text-[#1a1b21]">Histórico de Movimentações</h2>
                <p className="text-xs text-[#434652]">Detalhamento de entradas, saídas físicas e transferências operadas.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button 
                  onClick={exportTransactionsToCSV}
                  className="bg-white border border-[#c3c6d4] rounded-xl px-4 py-2 text-xs font-semibold hover:bg-[#f3f3fb] transition-all flex items-center gap-1.5 text-gray-700"
                  title="Exportar dados em formato CSV universal"
                >
                  <Download size={15} /> Exportar CSV
                </button>

                {!currentUser?.isGuest && (
                  <>
                    <button 
                      onClick={exportTransactionsToExcel}
                      className="bg-emerald-50 border border-emerald-200 text-[#107C41] rounded-xl px-4 py-2 text-xs font-bold hover:bg-emerald-100/70 transition-all flex items-center gap-1.5"
                      title="Salvar planilha formatada para Microsoft Excel"
                    >
                      <FileSpreadsheet size={15} /> Exportar Excel
                    </button>

                    <button 
                      onClick={exportTransactionsToPDF}
                      className="bg-red-50 border border-red-200 text-[#ba1a1a] rounded-xl px-4 py-2 text-xs font-bold hover:bg-red-100/70 transition-all flex items-center gap-1.5"
                      title="Gerar relatório de auditoria corporativa em PDF"
                    >
                      <FileText size={15} /> Exportar PDF
                    </button>

                    <button 
                      onClick={() => {
                        setWhatsAppPhone('');
                        setShowWhatsAppModal(true);
                      }}
                      className="bg-green-50 border border-green-200 text-[#128C7E] rounded-xl px-4 py-2 text-xs font-bold hover:bg-green-100/70 transition-all flex items-center gap-1.5"
                      title="Enviar sumário executivo de movimentações via WhatsApp"
                    >
                      <MessageSquare size={15} /> Enviar via WhatsApp
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Action Bar / Search + Segment Controls */}
            <div className="bg-white border border-[#c3c6d4] p-4 rounded-xl flex flex-col md:flex-row gap-4 justify-between items-center">
              
              <div className="relative w-full md:w-80">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#737783]" />
                <input 
                  type="text" 
                  value={transSearch}
                  onChange={(e) => {
                    setTransSearch(e.target.value);
                    setTransPage(1);
                  }}
                  placeholder="Pesquisar por produto ou responsável..."
                  className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-[#003178]"
                />
              </div>

              <div className="flex bg-[#f3f3fb] p-0.5 rounded-lg border border-[#c3c6d4] w-full md:w-auto">
                {(['Todas', 'Entradas', 'Saídas'] as const).map(type => (
                  <button 
                    key={type}
                    onClick={() => {
                      setTransTypeFilter(type);
                      setTransPage(1);
                    }}
                    className={`flex-1 md:flex-none px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${
                      transTypeFilter === type ? 'bg-[#003178] text-[#ffffff] shadow-sm' : 'text-[#434652] hover:bg-[#ededf5]'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>

            </div>

            {/* Transactions listings list in high-contrast */}
            <div className="bg-white border border-[#c3c6d4] rounded-2xl overflow-hidden shadow-sm">
              <div className="divide-y divide-[#ededf5]">
                {paginatedTransactions.length > 0 ? (
                  paginatedTransactions.map((tx) => {
                    const isInput = tx.type === 'entrada';
                    return (
                      <div 
                        key={tx.id}
                        className="grid grid-cols-1 md:grid-cols-12 gap-4 px-6 py-4 items-center hover:bg-[#f3f3fb]/20 transition-all text-xs"
                      >
                        {/* Column 1: Date & Time */}
                        <div className="md:col-span-2 flex flex-row md:flex-col gap-2 md:gap-0.5 items-center md:items-start text-[#434652]">
                          <span className="font-mono font-bold text-[#1a1b21]">{tx.date}</span>
                          <span className="text-[10px] bg-[#ededf5] px-1.5 py-0.5 rounded font-bold font-mono">{tx.time}</span>
                        </div>

                        {/* Column 2: Product Name */}
                        <div className="md:col-span-4 min-w-0">
                          <p className="font-bold text-[#003178] truncate">{tx.productName}</p>
                        </div>

                        {/* Column 3: Type Badge */}
                        <div className="md:col-span-2 flex justify-start md:justify-center">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                            isInput ? 'bg-green-100 text-green-800 border border-green-200' : 'bg-red-100 text-red-800 border border-red-200'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isInput ? 'bg-green-700' : 'bg-red-700'}`}></span>
                            {isInput ? 'Entrada' : 'Saída'}
                          </span>
                        </div>

                        {/* Column 4: Quantity */}
                        <div className="md:col-span-2 text-left md:text-right">
                          <span className={`text-base font-mono font-bold ${isInput ? 'text-green-700' : 'text-red-700'}`}>
                            {isInput ? `+ ${tx.quantity}` : `- ${Math.abs(tx.quantity)}`} <small className="text-[10px] text-[#434652]">un</small>
                          </span>
                        </div>

                        {/* Column 5: Operator & location */}
                        <div className="md:col-span-2 text-left md:text-right text-[#434652]">
                          <p className="font-semibold text-[#1a1b21]">{tx.user}</p>
                          <p className="text-[10px] leading-tight truncate">{tx.location}</p>
                        </div>

                      </div>
                    );
                  })
                ) : (
                  <div className="py-16 text-center text-[#434652] text-xs">
                    Sem registros para exibir com os filtros vigentes.
                  </div>
                )}
              </div>

              {/* Transactions pagination control */}
              {totalTransPages > 1 && (
                <div className="bg-[#f3f3fb]/60 p-4 border-t border-[#c3c6d4] flex items-center justify-between text-xs">
                  <span className="text-[#434652]">
                    Exibindo movimentações <b>{(transPage - 1) * transPerPage + 1}</b> de {filteredTransactions.length}
                  </span>
                  <div className="flex gap-1">
                    <button 
                      disabled={transPage === 1}
                      onClick={() => setTransPage(p => Math.max(1, p - 1))}
                      className="p-1 px-2 border border-[#c3c6d4] rounded bg-white hover:bg-[#f3f3fb] disabled:opacity-50"
                    >
                      Anterior
                    </button>
                    {Array.from({ length: totalTransPages }).map((_, idx) => (
                      <button 
                        key={idx}
                        onClick={() => setTransPage(idx + 1)}
                        className={`w-7 h-7 rounded text-xs font-bold ${
                          transPage === idx + 1 ? 'bg-[#003178] text-white' : 'bg-white border border-[#c3c6d4]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                    <button 
                      disabled={transPage === totalTransPages}
                      onClick={() => setTransPage(p => Math.min(totalTransPages, p + 1))}
                      className="p-1 px-2 border border-[#c3c6d4] rounded bg-white hover:bg-[#f3f3fb] disabled:opacity-50"
                    >
                      Próximo
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}

        {/* 4. AJUSTES (SETTINGS VIEW) */}
        {effectiveTab === 'ajustes' && (
          <div className="max-w-4xl mx-auto space-y-6">
            
            {/* Ricardo profile header details */}
            <div className="bg-white border border-[#c3c6d4] rounded-2xl p-6 flex flex-col md:flex-row items-center gap-6">
              <div className="relative">
                <img 
                  src={userProfile.avatar} 
                  alt={userProfile.name}
                  width={96}
                  height={96}
                  className="rounded-full object-cover border-4 border-[#cfe6f2]"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="text-center md:text-left flex-1 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input 
                    type="text" 
                    value={userProfile.name}
                    disabled={currentUser?.isGuest}
                    onChange={(e) => {
                      if (currentUser?.isGuest) return;
                      updateProfile({ ...userProfile, name: e.target.value });
                    }}
                    className={`font-semibold text-xl text-[#1a1b21] bg-transparent border-b border-[#c3c6d4] focus:border-[#003178] focus:outline-none py-1 text-center md:text-left shadow-none ${currentUser?.isGuest ? 'opacity-70 cursor-not-allowed' : ''}`}
                  />
                  <span className="bg-[#cfe6f2] text-[#071e27] px-3 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 mx-auto md:mx-0">
                    <ShieldCheck size={12} /> {currentUser?.isGuest ? 'Visitante' : 'Administrador / Gerente'}
                  </span>
                </div>
                <input 
                  type="text" 
                  value={userProfile.role}
                  disabled={currentUser?.isGuest}
                  onChange={(e) => {
                    if (currentUser?.isGuest) return;
                    updateProfile({ ...userProfile, role: e.target.value });
                  }}
                  className={`text-xs text-[#434652] bg-transparent border-b border-[#c3c6d4]/50 focus:border-[#003178] focus:outline-none w-48 text-center md:text-left py-0.5 ${currentUser?.isGuest ? 'opacity-70 cursor-not-allowed' : ''}`}
                />
                <p className="text-[10px] text-[#434652] font-mono leading-none">Matrícula ID: #{userProfile.id} • Servidor Ativo (Host)</p>
              </div>
            </div>

            {/* Bento blocks settings options */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Category manager */}
              <div className="bg-white border border-[#c3c6d4] rounded-2xl p-6 space-y-4">
                <h3 className="font-bold text-base text-[#1a1b21] flex items-center gap-2">
                  <FolderOpen size={18} className="text-[#003178]" /> Gerenciar Categorias de Materiais
                </h3>
                <p className="text-xs text-[#434652]">Adicione ou elimine grupos lógicos e catalogações de produtos.</p>
                
                <div className="flex gap-2">
                  <input 
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Nova categoria..."
                    className="flex-1 bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-1.5 text-xs focus:outline-none"
                  />
                  <button 
                    onClick={handleAddCategory}
                    className="bg-[#003178] text-white text-xs font-bold px-3 rounded-lg hover:opacity-90"
                  >
                    Adicionar
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-2 max-h-40 overflow-y-auto">
                  {categories.map(c => (
                    <span key={c} className="bg-[#ededf5] text-xs px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-semibold text-gray-800">
                      {c}
                      <X 
                        size={12} 
                        className="text-[#ba1a1a] cursor-pointer hover:scale-110" 
                        onClick={() => handleRemoveCategory(c)}
                      />
                    </span>
                  ))}
                </div>
              </div>

              {/* Warehouse safety and preferences values */}
              <div className="bg-white border border-[#c3c6d4] rounded-2xl p-6 space-y-3">
                <h3 className="font-bold text-base text-[#1a1b21] flex items-center gap-2">
                  <Settings size={18} className="text-[#003178]" /> Preferências Operacionais
                </h3>
                <p className="text-xs text-[#434652]">Ajustes de segurança e alertas operacionais de estoque.</p>
                
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-xs">Alertas de Estoque Crítico</p>
                      <p className="text-[10px] text-[#434652]">Notificar no painel e topo de tela</p>
                    </div>
                    <input type="checkbox" defaultChecked className="rounded text-[#003178] focus:ring-[#003178]" />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-xs">Modo Auditoria em Campo</p>
                      <p className="text-[10px] text-[#434652]">Realizar auditorias físicas recorrentes de inventário</p>
                    </div>
                    <input type="checkbox" defaultChecked className="rounded text-[#003178] focus:ring-[#003178]" />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-xs">Integração Externa</p>
                      <p className="text-[10px] text-[#434652]">Sincronização offline-first ativa</p>
                    </div>
                    <span className="text-[10px] text-green-700 bg-green-100 px-2 py-0.5 rounded font-bold uppercase">Ativo</span>
                  </div>
                </div>
              </div>

            </div>

            {/* Supabase Integration Sync Panel */}
            <div className="bg-white border border-[#c3c6d4] rounded-2xl p-6 space-y-6">
              <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-[#e9eaf2]">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-[#0284c7]/10 text-[#0284c7] rounded-xl shrink-0">
                    <Warehouse size={26} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-[#1a1b21]">Sincronização com Supabase (PostgreSQL)</h3>
                    <p className="text-xs text-[#434652]">Sincronize o estoque e movimentações locais com o banco de dados hospedado no Supabase.</p>
                  </div>
                </div>
                <button
                  onClick={handleSyncSupabase}
                  disabled={syncing}
                  className={`bg-[#003178] hover:opacity-90 text-white font-bold text-xs py-2.5 px-5 rounded-xl flex items-center gap-2 shadow-sm transition-all whitespace-nowrap self-stretch lg:self-auto justify-center ${syncing ? 'opacity-80 cursor-wait' : ''}`}
                >
                  <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
                  {syncing ? 'Sincronizando...' : 'Sincronizar Agora'}
                </button>
              </div>

              {/* Database and Environment Status Check */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Connection Status Card */}
                <div className="border border-[#c3c6d4] rounded-xl p-4 bg-slate-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-[#1a1b21] flex items-center gap-1.5">
                      <SlidersHorizontal size={14} className="text-[#434652]" />
                      Status da DATABASE_URL:
                    </span>
                    <button 
                      onClick={fetchSupabaseStatus}
                      disabled={loadingSupabaseStatus}
                      className="text-[10px] text-[#003178] hover:underline font-semibold flex items-center gap-1"
                    >
                      <RefreshCw size={10} className={loadingSupabaseStatus ? 'animate-spin' : ''} />
                      Testar Novamente
                    </button>
                  </div>

                  {loadingSupabaseStatus ? (
                    <div className="text-xs text-gray-500 animate-pulse py-2">Testando conexão com o Supabase...</div>
                  ) : !supabaseDetails ? (
                    <div className="text-xs text-amber-600 font-semibold">Status de conexão indisponível</div>
                  ) : !supabaseDetails.databaseUrlConfigured ? (
                    <div className="bg-amber-50 text-amber-700 border border-amber-200 p-2.5 rounded-lg text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1">
                        <AlertTriangle size={14} /> DATABASE_URL Pendente
                      </div>
                      <p className="text-[10px] leading-relaxed">Defina a variável <code className="bg-amber-100 px-1 rounded">DATABASE_URL</code> nas Configurações da plataforma do AI Studio para desbloquear a persistência em nuvem.</p>
                    </div>
                  ) : supabaseDetails.connectionTestStatus ? (
                    <div className="space-y-2">
                      <div className="bg-emerald-50 text-emerald-800 border border-emerald-200 p-2.5 rounded-lg text-xs">
                        <div className="font-bold flex items-center gap-1">
                          <CheckCircle size={14} className="text-emerald-600" /> Conectado ao Supabase!
                        </div>
                        <p className="text-[10px] text-emerald-700 mt-1">Sua string de conexão PostgreSQL do Supabase foi validada e está totalmente operacional.</p>
                      </div>
                      <div className="text-[10px] text-[#434652] space-y-0.5 bg-white p-2 rounded border border-[#e9eaf2]">
                        <div><span className="font-semibold">Host:</span> <span className="font-mono">{supabaseDetails.dbDetails.host}</span></div>
                        <div><span className="font-semibold">BD:</span> <span className="font-mono">{supabaseDetails.dbDetails.database}</span></div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-rose-50 text-rose-800 border border-rose-200 p-2.5 rounded-lg text-xs space-y-1">
                      <div className="font-bold flex items-center gap-1">
                        <AlertTriangle size={14} /> Erro de Conexão
                      </div>
                      <p className="text-[10px] font-mono leading-relaxed bg-white/50 p-1.5 rounded text-rose-900 border border-rose-100 overflow-x-auto max-h-20 scrollbar-thin">
                        {supabaseDetails.connectionError}
                      </p>
                    </div>
                  )}
                </div>

                {/* Drizzle Migrations Status Card */}
                <div className="border border-[#c3c6d4] rounded-xl p-4 bg-slate-50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-[#1a1b21] flex items-center gap-1.5">
                      <FileSpreadsheet size={14} className="text-[#434652]" />
                      Gerenciador de Migrações:
                    </span>
                    <button
                      onClick={handleRunMigrations}
                      disabled={runningMigrationsState || !supabaseDetails?.databaseUrlConfigured}
                      className={`text-[10px] font-bold text-white bg-[#003178] px-2.5 py-1 rounded-lg flex items-center gap-1 hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      <RefreshCw size={10} className={runningMigrationsState ? 'animate-spin' : ''} />
                      Executar Migrations
                    </button>
                  </div>

                  {supabaseDetails && supabaseDetails.migrations.length > 0 ? (
                    <div className="space-y-2">
                      <div className="bg-sky-50 text-sky-800 border border-sky-100 p-2.5 rounded-lg text-xs">
                        <span className="font-bold">Mapeamento de Migrações Concluído:</span> Foram encontradas <span className="font-bold">{supabaseDetails.migrations.length}</span> migrações locais no Drizzle ORM estruturadas para o Supabase.
                      </div>
                      <div className="bg-white rounded border border-[#e9eaf2] p-2">
                        <span className="text-[10px] font-bold text-[#434652] block mb-1">Migrações Geradas (drizzle/):</span>
                        <div className="max-h-20 overflow-y-auto space-y-1 text-[10px] font-mono scrollbar-thin">
                          {supabaseDetails.migrations.map((mig, idx) => (
                            <div key={idx} className="flex items-center gap-1.5 text-slate-700 bg-slate-50 px-1.5 py-0.5 rounded leading-none border border-slate-100">
                              <FileText size={10} className="text-[#0284c7]" />
                              {mig}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-gray-400 py-4 text-center">Nenhuma migração disponível para gerenciar de forma autônoma.</div>
                  )}
                </div>
              </div>

              {/* Offline mode banner explanation */}
              <div className="bg-[#f0f9ff] text-[#0369a1] border border-[#bae6fd] p-3.5 rounded-xl text-xs flex gap-2">
                <ShieldCheck size={18} className="shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Resiliência Offline-First:</span> O sistema operacional do Gira Controle mantém o estoque 100% gravado no navegador em tempo real. Se houver erro ou ausência de conexão, nada se perde. Você pode Sincronizar Agora e Executar Migrações sob demanda assim que seu banco de dados Supabase estiver configurado!
                </div>
              </div>
            </div>

            {/* Logout panel and system diagnostics */}
            <div className="bg-white border border-[#c3c6d4] p-6 rounded-2xl flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="text-center sm:text-left">
                <p className="text-xs text-[#434652]">Gira Controle • Licença Corporativa Permanente</p>
                <p className="text-[10px] text-[#737783] mt-1">Versão do Sistema: v2.4.12-stable • Banco de dados: Supabase PostgreSQL (com sincronizador offline)</p>
              </div>
              <button 
                onClick={() => {
                  if (confirm('Deseja realmente sair da sua sessão operacional do Gira Controle?')) {
                    triggerToast('Saindo... Sessão encerrada de mentira (app ativo!)');
                  }
                }}
                className="bg-[#ba1a1a] text-white font-semibold text-xs px-5 py-2.5 rounded-xl hover:opacity-90 flex items-center gap-2"
              >
                <LogOut size={14} /> Sair da Conta
              </button>
            </div>

          </div>
        )}

      </main>

      {/* Floating Action Button (FAB) for speedy Stock Action */}
      {!currentUser?.isGuest && (
        <button 
          onClick={() => {
            setSelectedProductId('');
            setAddedQuantity(1);
            setAddStockMode('existing');
            setShowAddStockModal(true);
          }}
          className="fixed bottom-24 right-5 sm:right-10 z-40 bg-[#003178] text-[#ffffff] hover:opacity-95 p-4 rounded-full shadow-2xl active:scale-95 transition-transform flex items-center justify-center "
          title="Dar Entrada de Estoque"
        >
          <Plus size={24} />
        </button>
      )}

      {/* Bottom Sticky Tab-Bar Navigation mimicking design sheets exactly */}
      <nav className="fixed bottom-0 left-0 right-0 h-20 bg-white border-t border-[#c3c6d4] z-40 flex items-center justify-around px-4 shadow-lg pb-safe">
        
        {/* Dashboard Tab */}
        <button 
          onClick={() => {
            if (currentUser?.isGuest) {
              triggerToast('Painel indisponível para visitantes. Faça login com um operador.', 'warning');
              return;
            }
            setActiveTab('dashboard');
          }}
          className={`flex flex-col items-center gap-1 px-4 py-1 rounded-2xl transition-all ${
            currentUser?.isGuest ? 'opacity-40 cursor-not-allowed' : ''
          } ${
            effectiveTab === 'dashboard' ? 'bg-[#cfe6f2] text-[#071e27] font-extrabold' : 'text-[#434652] hover:bg-[#f3f3fb]'
          }`}
          disabled={currentUser?.isGuest}
        >
          <LayoutDashboard size={20} />
          <span className="text-[10px] tracking-wide font-semibold mt-0.5 flex items-center gap-0.5">
            {currentUser?.isGuest && <Lock size={10} />} Dashboard
          </span>
        </button>

        {/* Estoque Tab */}
        <button 
          onClick={() => setActiveTab('estoque')}
          className={`flex flex-col items-center gap-1 px-4 py-1 rounded-2xl transition-all ${
            effectiveTab === 'estoque' ? 'bg-[#cfe6f2] text-[#071e27] font-extrabold' : 'text-[#434652] hover:bg-[#f3f3fb]'
          }`}
        >
          <Package size={20} />
          <span className="text-[10px] tracking-wide font-semibold mt-0.5">Estoque</span>
        </button>

        {/* Levantamento Tab */}
        <button 
          onClick={() => {
            if (currentUser?.isGuest) {
              triggerToast('Painel de levantamento indisponível para visitantes.', 'warning');
              return;
            }
            setActiveTab('levantamento');
          }}
          className={`flex flex-col items-center gap-1 px-4 py-1 rounded-2xl transition-all ${
            currentUser?.isGuest ? 'opacity-40 cursor-not-allowed' : ''
          } ${
            effectiveTab === 'levantamento' ? 'bg-[#cfe6f2] text-[#071e27] font-extrabold' : 'text-[#434652] hover:bg-[#f3f3fb]'
          }`}
          disabled={currentUser?.isGuest}
        >
          <ClipboardCheck size={20} />
          <span className="text-[10px] tracking-wide font-semibold mt-0.5 flex items-center gap-0.5">
            {currentUser?.isGuest && <Lock size={10} />} Levantamento
          </span>
        </button>

        {/* Transações Tab */}
        <button 
          onClick={() => {
            if (currentUser?.isGuest) {
              triggerToast('Histórico de transações indisponível para visitantes.', 'warning');
              return;
            }
            setActiveTab('transações');
          }}
          className={`flex flex-col items-center gap-1 px-4 py-1 rounded-2xl transition-all ${
            currentUser?.isGuest ? 'opacity-40 cursor-not-allowed' : ''
          } ${
            effectiveTab === 'transações' ? 'bg-[#cfe6f2] text-[#071e27] font-extrabold' : 'text-[#434652] hover:bg-[#f3f3fb]'
          }`}
          disabled={currentUser?.isGuest}
        >
          <ArrowLeftRight size={20} />
          <span className="text-[10px] tracking-wide font-semibold mt-0.5 flex items-center gap-0.5">
            {currentUser?.isGuest && <Lock size={10} />} Transações
          </span>
        </button>

        {/* Ajustes Tab */}
        <button 
          onClick={() => {
            if (currentUser?.isGuest) {
              triggerToast('Configurações indisponíveis para visitantes.', 'warning');
              return;
            }
            setActiveTab('ajustes');
          }}
          className={`flex flex-col items-center gap-1 px-4 py-1 rounded-2xl transition-all ${
            currentUser?.isGuest ? 'opacity-40 cursor-not-allowed' : ''
          } ${
            effectiveTab === 'ajustes' ? 'bg-[#cfe6f2] text-[#071e27] font-extrabold' : 'text-[#434652] hover:bg-[#f3f3fb]'
          }`}
          disabled={currentUser?.isGuest}
        >
          <Settings size={20} />
          <span className="text-[10px] tracking-wide font-semibold mt-0.5 flex items-center gap-0.5">
            {currentUser?.isGuest && <Lock size={10} />} Ajustes
          </span>
        </button>

      </nav>

      {/* ---- MODALS OVERLAY SYSTEM ---- */}

      {/* MODAL 1: ADICIONAR ESTOQUE (Add Stock - Existing / New) */}
      <AnimatePresence>
        {showAddStockModal && (
          <div className="fixed inset-0 bg-[#1a1b21]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-[#c3c6d4] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl relative"
            >
              <button 
                onClick={() => setShowAddStockModal(false)}
                className="absolute top-4 right-4 p-1.5 bg-[#f3f3fb] hover:bg-[#ededf5] rounded-lg"
              >
                <X size={16} />
              </button>

              <h2 className="text-xl font-extrabold text-[#003178] flex items-center gap-2">
                <Plus size={20} /> Entrada de Materiais
              </h2>
              <p className="text-xs text-[#434652]">Lance a entrada física de quantidades ou cadastre produtos inéditos.</p>

              {/* Mode switch Segment */}
              <div className="flex bg-[#f3f3fb] p-0.5 rounded-lg border border-[#c3c6d4]/80">
                <button 
                  type="button"
                  onClick={() => setAddStockMode('existing')}
                  className={`flex-1 py-1.5 rounded-md text-xs font-semibold ${
                    addStockMode === 'existing' ? 'bg-white font-bold shadow-xs' : 'text-[#434652]'
                  }`}
                >
                  Item Existente
                </button>
                <button 
                  type="button"
                  onClick={() => setAddStockMode('new')}
                  className={`flex-1 py-1.5 rounded-md text-xs font-semibold ${
                    addStockMode === 'new' ? 'bg-white font-bold shadow-xs' : 'text-[#434652]'
                  }`}
                >
                  Novo Item do Catálogo
                </button>
              </div>

              <form onSubmit={handleAddStock} className="space-y-4 pt-1">
                {addStockMode === 'existing' ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Selecione o Produto *</label>
                      <select 
                        required
                        value={selectedProductId}
                        onChange={(e) => setSelectedProductId(e.target.value)}
                        className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:outline-none"
                      >
                        <option value="">-- Escolha um material --</option>
                        {products.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} -- Estoque atual: {p.stock} un
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-gray-700 mb-1">Nome do Produto *</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Ex: Sensor Óptico Difuso M18"
                        value={newProdName}
                        onChange={(e) => setNewProdName(e.target.value)}
                        className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Categoria *</label>
                      <select 
                        required
                        value={newProdCategory}
                        onChange={(e) => setNewProdCategory(e.target.value)}
                        className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:outline-none"
                      >
                        {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 mb-1">Estoque Crítico (Mínimo)</label>
                      <input 
                        type="number" 
                        min="1"
                        value={newProdMinStock}
                        onChange={(e) => setNewProdMinStock(parseInt(e.target.value))}
                        className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="bg-[#cfe6f2]/20 p-4 rounded-xl border border-[#cfe6f2]">
                  <label className="block text-xs font-bold text-[#071e27] mb-1.5">
                    {addStockMode === 'existing' ? 'Quantidade a Adicionar *' : 'Quantidade para Carga Inicial *'}
                  </label>
                  <div className="flex items-center gap-3">
                    <button 
                      type="button"
                      onClick={() => setAddedQuantity(prev => Math.max(1, prev - 1))}
                      className="bg-[#003178] text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold text-lg"
                    >
                      -
                    </button>
                    <input 
                      type="number" 
                      min="1"
                      required
                      value={addedQuantity}
                      onChange={(e) => setAddedQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="flex-1 text-center bg-white border border-[#c3c6d4] rounded-lg h-8 text-xs font-semibold"
                    />
                    <button 
                      type="button"
                      onClick={() => setAddedQuantity(prev => prev + 1)}
                      className="bg-[#003178] text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold text-lg"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 justify-end pt-2 border-t border-[#ededf5]">
                  <button 
                    type="button"
                    onClick={() => setShowAddStockModal(false)}
                    className="border border-[#c3c6d4] text-[#434652] hover:bg-[#f3f3fb] font-semibold px-4 py-2 rounded-xl text-xs"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="bg-[#003178] text-white hover:opacity-95 font-semibold px-6 py-2 rounded-xl text-xs"
                  >
                    Confirmar Entrada
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: REGISTRAR NOVA VENDA (New Sale / Deduct Stock) */}
      <AnimatePresence>
        {showNewSaleModal && (
          <div className="fixed inset-0 bg-[#1a1b21]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-[#c3c6d4] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl relative"
            >
              <button 
                onClick={() => setShowNewSaleModal(false)}
                className="absolute top-4 right-4 p-1.5 bg-[#f3f3fb] hover:bg-[#ededf5] rounded-lg"
              >
                <X size={16} />
              </button>

              <h2 className="text-xl font-extrabold text-[#ba1a1a] flex items-center gap-2">
                <ArrowLeftRight size={20} /> Registrar Saída de Material
              </h2>
              <p className="text-xs text-[#434652]">Reduza unidades do inventário inserindo detalhes de circulação e consumo.</p>

              <form onSubmit={handleNewSale} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Selecione o Item para Saída *</label>
                  <select 
                    required
                    value={saleProductId}
                    onChange={(e) => {
                      setSaleProductId(e.target.value);
                      setSaleQuantity(1);
                    }}
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:outline-none"
                  >
                    <option value="">-- Escolha um material --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                        {p.name} -- Disponível: {p.stock} un {p.stock <= 0 ? '(SEM ESTOQUE)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Setor / Destinatário *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: Produção B"
                      value={saleRecipient}
                      onChange={(e) => setSaleRecipient(e.target.value)}
                      className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1">Ponto de Expedição *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: Terminal 2"
                      value={saleLocation}
                      onChange={(e) => setSaleLocation(e.target.value)}
                      className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="bg-[#ffdad6]/20 p-4 rounded-xl border border-[#ffdad6]">
                  <label className="block text-xs font-bold text-[#ba1a1a] mb-1.5">Quantidade para Baixa *</label>
                  <div className="flex items-center gap-3">
                    <button 
                      type="button"
                      onClick={() => setSaleQuantity(prev => Math.max(1, prev - 1))}
                      className="bg-[#ba1a1a] text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold text-lg"
                    >
                      -
                    </button>
                    <input 
                      type="number" 
                      min="1"
                      required
                      value={saleQuantity}
                      onChange={(e) => setSaleQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                      className="flex-1 text-center bg-white border border-[#c3c6d4] rounded-lg h-8 text-xs font-semibold"
                    />
                    <button 
                      type="button"
                      onClick={() => {
                        const targetProd = products.find(p => p.id === saleProductId);
                        if (!targetProd) return;
                        setSaleQuantity(prev => Math.min(targetProd.stock, prev + 1));
                      }}
                      className="bg-[#ba1a1a] text-white w-8 h-8 rounded-lg flex items-center justify-center font-bold text-lg"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex gap-3 justify-end pt-2 border-t border-[#ededf5]">
                  <button 
                    type="button"
                    onClick={() => setShowNewSaleModal(false)}
                    className="border border-[#c3c6d4] text-[#434652] hover:bg-[#f3f3fb] font-semibold px-4 py-2 rounded-xl text-xs"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="bg-[#ba1a1a] text-white hover:opacity-95 font-semibold px-6 py-2 rounded-xl text-xs"
                  >
                    Confirmar Saída
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: EDITAR DETALHES DE PRODUTO EXISTENTE */}
      <AnimatePresence>
        {showEditProductModal && (
          <div className="fixed inset-0 bg-[#1a1b21]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-[#c3c6d4] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl relative"
            >
              <button 
                onClick={() => setShowEditProductModal(null)}
                className="absolute top-4 right-4 p-1.5 bg-[#f3f3fb] hover:bg-[#ededf5] rounded-lg"
              >
                <X size={16} />
              </button>

              <h2 className="text-xl font-extrabold text-[#003178] flex items-center gap-2">
                <Pencil size={20} /> Editar Cadastro de Material
              </h2>
              <p className="text-xs text-[#434652]">Ajuste valores de catálogo, categoria e níveis de alerta mínimos de segurança.</p>

              <form onSubmit={handleEditProductSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-0.5">Nome do Produto</label>
                  <input 
                    type="text" 
                    required
                    value={showEditProductModal.name}
                    onChange={(e) => setShowEditProductModal({ ...showEditProductModal, name: e.target.value })}
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-0.5">Mínimo de Segurança</label>
                  <input 
                    type="number" 
                    required
                    value={showEditProductModal.minStock}
                    onChange={(e) => setShowEditProductModal({ ...showEditProductModal, minStock: parseInt(e.target.value) || 0 })}
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-0.5">Categoria</label>
                  <select 
                    value={showEditProductModal.category}
                    onChange={(e) => setShowEditProductModal({ ...showEditProductModal, category: e.target.value })}
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:outline-none"
                  >
                    {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>

                <div className="flex gap-3 justify-end pt-2 border-t border-[#ededf5]">
                  <button 
                    type="button"
                    onClick={() => setShowEditProductModal(null)}
                    className="border border-[#c3c6d4] text-[#434652] hover:bg-[#f3f3fb] font-semibold px-4 py-2 rounded-xl text-xs"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="bg-[#003178] text-white hover:opacity-95 font-semibold px-6 py-2 rounded-xl text-xs"
                  >
                    Salvar Alterações
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 4: INSTANT WHATSAPP EXPORTER */}
      <AnimatePresence>
        {showWhatsAppModal && (
          <div className="fixed inset-0 bg-[#1a1b21]/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-[#c3c6d4] rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl relative"
            >
              <button 
                onClick={() => setShowWhatsAppModal(false)}
                className="absolute top-4 right-4 p-1.5 bg-[#f3f3fb] hover:bg-[#ededf5] rounded-lg"
              >
                <X size={16} />
              </button>

              <div className="flex items-center gap-2 text-[#128C7E]">
                <MessageSquare size={22} className="shrink-0" />
                <h2 className="text-lg font-extrabold text-[#128C7E]">Configurar Envio WhatsApp</h2>
              </div>
              
              <p className="text-xs text-[#434652] leading-relaxed">
                Você pode enviar o relatório de estoque formatado diretamente para um número ou compartilhar em grupos.
              </p>

              <div className="space-y-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Celular / Grupo (Opcional)</label>
                  <input 
                    type="text"
                    placeholder="Ex: 11999999999 (DDD + Número)"
                    value={whatsAppPhone}
                    onChange={(e) => setWhatsAppPhone(e.target.value)}
                    className="w-full bg-[#f3f3fb] border border-[#c3c6d4] rounded-lg px-3 py-2 text-xs focus:ring-1 focus:ring-[#128C7E] outline-none"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">Se deixar em branco, o WhatsApp abrirá para você escolher o contato manualmente.</p>
                </div>

                <div className="bg-green-50/50 border border-green-100 p-3 rounded-lg space-y-1">
                  <p className="text-[10px] uppercase font-bold text-[#128C7E]">Resumo da Mensagem:</p>
                  <p className="text-[10px] text-gray-600 leading-tight">
                    💧 <b>GIRA BEBEDOUROS</b><br/>
                    Relatório contendo resumo consolidado geral e as últimas 5 movimentações logadas no sistema.
                  </p>
                </div>

                <div className="flex gap-3 justify-end pt-2 border-t border-[#ededf5]">
                  <button 
                    type="button"
                    onClick={() => setShowWhatsAppModal(false)}
                    className="border border-[#c3c6d4] text-[#434652] hover:bg-[#f3f3fb] font-semibold px-4 py-2 rounded-xl text-xs"
                  >
                    Voltar
                  </button>
                  <button 
                    type="button"
                    onClick={() => sendReportToWhatsApp(whatsAppPhone)}
                    className="bg-[#128C7E] text-white hover:opacity-95 font-bold px-6 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-sm"
                  >
                    Enviar Mensagem
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

        </>
      )}

    </div>
  );
}
