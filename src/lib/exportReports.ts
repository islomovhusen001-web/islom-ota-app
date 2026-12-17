import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatCurrency, formatDateTime } from './format';
import { Expense, Order } from '../types/pos';

export interface ReportSummary {
  periodLabel: string;
  cafeName: string;
  totalSales: number;
  totalExpenses: number;
  netProfit: number;
  cashTotal: number;
  cardTotal: number;
  digitalTotal: number;
  orderCount: number;
  averageOrder: number;
  topDishes: { name: string; quantity: number; revenue: number }[];
  waiterStats: { name: string; orderCount: number; revenue: number }[];
  orders: Order[];
  expenses: Expense[];
}

export function exportReportToPdf(summary: ReportSummary): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFontSize(18);
  doc.text(`${summary.cafeName} — Moliyaviy Hisobot`, 14, 18);

  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Davr: ${summary.periodLabel}`, 14, 25);
  doc.text(`Yaratilgan vaqt: ${formatDateTime(new Date())}`, 14, 30);

  autoTable(doc, {
    startY: 36,
    head: [["Ko'rsatkich", 'Qiymat']],
    body: [
      ['Jami savdo', formatCurrency(summary.totalSales)],
      ['Jami xarajatlar', formatCurrency(summary.totalExpenses)],
      ['Sof daromad', formatCurrency(summary.netProfit)],
      ['Naqd pul tushumi', formatCurrency(summary.cashTotal)],
      ['Plastik karta tushumi', formatCurrency(summary.cardTotal)],
      ['Click / Payme tushumi', formatCurrency(summary.digitalTotal)],
      ['Buyurtmalar soni', `${summary.orderCount} ta`],
      ["O'rtacha buyurtma summasi", formatCurrency(summary.averageOrder)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [11, 23, 42], textColor: [255, 255, 255] },
  });

  const afterSummaryY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100;

  if (summary.topDishes.length > 0) {
    autoTable(doc, {
      startY: afterSummaryY + 8,
      head: [['Eng ko‘p sotilgan taomlar', 'Soni', 'Tushum']],
      body: summary.topDishes.slice(0, 10).map((d) => [
        d.name,
        `${d.quantity} ta`,
        formatCurrency(d.revenue),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [180, 131, 39], textColor: [255, 255, 255] },
    });
  }

  const afterDishesY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? afterSummaryY + 20;

  if (summary.waiterStats.length > 0) {
    autoTable(doc, {
      startY: afterDishesY + 8,
      head: [['Ofitsiant', 'Buyurtmalar', 'Jami savdo']],
      body: summary.waiterStats.map((w) => [
        w.name,
        `${w.orderCount} ta`,
        formatCurrency(w.revenue),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [11, 23, 42], textColor: [255, 255, 255] },
    });
  }

  const safeDate = new Date().toISOString().slice(0, 10);
  doc.save(`islom_ota_hisobot_${safeDate}.pdf`);
}

export function exportReportToExcel(summary: ReportSummary): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = [
    ["Ko'rsatkich", 'Qiymat'],
    ['Kafe nomi', summary.cafeName],
    ['Davr', summary.periodLabel],
    ['Jami savdo', summary.totalSales],
    ['Jami xarajatlar', summary.totalExpenses],
    ['Sof daromad', summary.netProfit],
    ['Naqd pul tushumi', summary.cashTotal],
    ['Plastik karta tushumi', summary.cardTotal],
    ['Click / Payme tushumi', summary.digitalTotal],
    ['Buyurtmalar soni', summary.orderCount],
    ["O'rtacha buyurtma summasi", Math.round(summary.averageOrder)],
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), 'Umumiy hisobot');

  const dishRows = [
    ['Taom nomi', 'Sotilgan soni', 'Jami tushum'],
    ...summary.topDishes.map((d) => [d.name, d.quantity, d.revenue]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dishRows), 'Top taomlar');

  const waiterRows = [
    ['Ofitsiant ismi', 'Buyurtmalar soni', 'Jami savdo'],
    ...summary.waiterStats.map((w) => [w.name, w.orderCount, w.revenue]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(waiterRows), 'Ofitsiantlar');

  const orderRows = [
    ['Raqam', 'Ofitsiant', 'Stol', 'Holat', "To'lov turi", "To'lov holati", 'Summa', 'Vaqt'],
    ...summary.orders.map((o) => [
      o.orderNumber,
      o.waiterName,
      o.tableNumber,
      o.status,
      o.paymentMethod,
      o.paymentStatus,
      o.totalAmount,
      formatDateTime(o.createdAt),
    ]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(orderRows), 'Buyurtmalar');

  const expenseRows = [
    ['Nomi', 'Kategoriya', 'Summa', 'Sana', 'Izoh'],
    ...summary.expenses.map((e) => [e.title, e.category, e.amount, e.expenseDate, e.note]),
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(expenseRows), 'Xarajatlar');

  const safeDate = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `islom_ota_hisobot_${safeDate}.xlsx`);
}
