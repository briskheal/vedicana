import React from 'react';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import models from '../../../../models/index.js';
import PrintInvoiceButton from '../../../../components/PrintInvoiceButton.js';
import fs from 'fs';
import path from 'path';
import { Op } from 'sequelize';
import { getSiteSettings, getLogoConfig } from '../../../../lib/siteSettings.js';

const { Order, OrderItem, Product, User } = models;

export const dynamic = 'force-dynamic';

export default async function InvoicePage({ params }) {
  const resolvedParams = await params;
  const { id } = resolvedParams;

  // Fetch Order with products (including tax_rate) & customer relation details
  const dbOrder = await Order.findByPk(id, {
    include: [
      { model: User, attributes: ['name', 'email', 'address', 'phone'] },
      {
        model: OrderItem,
        include: [{ model: Product, attributes: ['title', 'price', 'slug', 'tax_rate'] }]
      }
    ]
  });

  if (!dbOrder) {
    notFound();
  }

  const order = dbOrder.get({ plain: true });

  // Count how many orders exist with id <= order.id to get the sequential index (excluding cancelled orders)
  const orderSeqNumber = await Order.count({
    where: {
      id: {
        [Op.lte]: order.id
      },
      status: {
        [Op.ne]: 'cancelled'
      }
    }
  });
  
  const companySettings = await getSiteSettings();

  // Load brand logo exists status & logo height
  const logoConfig = await getLogoConfig();
  const hasLogo = logoConfig.exists;
  const logoUrl = logoConfig.url || '/logo.webp';
  const logoHeight = logoConfig.height;
  
  // Format User database address if exists
  let userDbAddress = '';
  if (order.User?.address) {
    try {
      const parsedUserAddr = JSON.parse(order.User.address);
      if (parsedUserAddr && typeof parsedUserAddr === 'object') {
        userDbAddress = [
          parsedUserAddr.address,
          parsedUserAddr.city,
          parsedUserAddr.state,
          parsedUserAddr.pincode
        ].filter(Boolean).join(', ');
      } else {
        userDbAddress = order.User.address;
      }
    } catch {
      userDbAddress = order.User.address;
    }
  }

  // Parse Shipping and Billing Address Information
  let billing = {};
  let shipping = {};
  let rawShipping = {};
  try {
    rawShipping = JSON.parse(order.shippingAddress);
    
    // Billing Details
    billing = {
      name: `${rawShipping.billingFirstName || ''} ${rawShipping.billingLastName || ''}`.trim() || order.User?.name || 'Valued Customer',
      company: rawShipping.billingCompanyName || '',
      gst: rawShipping.billingGst || '',
      address: rawShipping.billingAddress || userDbAddress || 'N/A',
      city: rawShipping.billingCity || '',
      state: rawShipping.billingState || 'Odisha',
      pincode: rawShipping.billingPincode || '',
      phone: rawShipping.billingPhone || order.User?.phone || 'N/A',
      email: rawShipping.billingEmail || order.User?.email || 'N/A'
    };

    // Shipping Details
    if (rawShipping.shipToDifferentAddress) {
      shipping = {
        name: `${rawShipping.shippingFirstName || ''} ${rawShipping.shippingLastName || ''}`.trim() || billing.name,
        company: rawShipping.shippingCompanyName || '',
        gst: rawShipping.shippingGst || '',
        address: rawShipping.shippingAddress || billing.address,
        city: rawShipping.shippingCity || billing.city,
        state: rawShipping.shippingState || billing.state,
        pincode: rawShipping.shippingPincode || billing.pincode,
        phone: rawShipping.shippingPhone || billing.phone,
        email: billing.email
      };
    } else {
      shipping = { ...billing };
    }
  } catch (err) {
    console.error('Error parsing shipping details JSON, falling back to legacy/user database fields:', err);
    billing = {
      name: order.User?.name || 'Valued Customer',
      address: userDbAddress || order.shippingAddress || 'N/A',
      city: '',
      state: 'Odisha',
      pincode: '',
      phone: order.User?.phone || 'N/A',
      email: order.User?.email || 'N/A'
    };
    shipping = {
      name: order.User?.name || 'Valued Customer',
      address: order.shippingAddress || userDbAddress || 'N/A',
      city: '',
      state: 'Odisha',
      pincode: '',
      phone: order.User?.phone || 'N/A',
      email: order.User?.email || 'N/A'
    };
  }

  const billingState = (shipping.state || 'Odisha').trim();
  const isIntraState = billingState.toLowerCase() === 'odisha';

  const discount = parseFloat(order.discountAmount || 0);
  const netPaidTotal = parseFloat(order.totalAmount || 0);

  // Calculate Order raw subtotal inclusive of GST
  const rawSubtotal = (order.OrderItems || []).reduce((acc, item) => {
    return acc + (parseFloat(item.price) * parseInt(item.quantity, 10));
  }, 0);

  // Backtrack Shipping Charges
  const shippingFee = Math.max(0, Math.round(netPaidTotal - (rawSubtotal - discount)));

  let totalTaxableValue = 0;
  let totalCGST = 0;
  let totalSGST = 0;
  let totalIGST = 0;
  let totalTaxAmount = 0;

  // Map and calculate taxes net of proportional discounts
  const invoiceItems = (order.OrderItems || []).map(item => {
    const qty = parseInt(item.quantity, 10);
    const unitPriceInclusive = parseFloat(item.price);
    const subtotalInclusive = unitPriceInclusive * qty;
    
    // Proportional share of the coupon discount
    const itemDiscountShare = rawSubtotal > 0 ? (subtotalInclusive / rawSubtotal) * discount : 0;
    const netItemSubtotalInclusive = subtotalInclusive - itemDiscountShare;

    // Custom tax rate from database, defaults to 5
    const itemTaxRate = item.Product?.tax_rate ?? 5;
    
    // Reverse tax calculation from net inclusive paid price
    const taxableValue = netItemSubtotalInclusive / (1 + itemTaxRate / 100);
    const taxAmount = netItemSubtotalInclusive - taxableValue;

    totalTaxableValue += taxableValue;
    totalTaxAmount += taxAmount;

    let cgst = 0, sgst = 0, igst = 0;
    if (isIntraState) {
      cgst = taxAmount / 2;
      sgst = taxAmount / 2;
      totalCGST += cgst;
      totalSGST += sgst;
    } else {
      igst = taxAmount;
      totalIGST += igst;
    }

    return {
      title: item.variant 
        ? `${item.Product?.title || 'Organic Ayurvedic Formulation'} (${item.variant})`
        : (item.Product?.title || 'Organic Ayurvedic Formulation'),
      hsn: '30049011', // Standard HSN code for Ayurvedic preparations
      qty,
      unitPriceInclusive,
      taxableValue,
      taxAmount,
      taxRate: itemTaxRate,
      cgst,
      sgst,
      igst,
      subtotalInclusive,
      netItemSubtotalInclusive
    };
  });

  const merchantName = encodeURIComponent(companySettings.bank_account_name || companySettings.company_name);
  const effectiveUpiId = (companySettings.bank_upi_id || '').trim() ||
    (companySettings.bank_account_no && companySettings.bank_ifsc
      ? `${String(companySettings.bank_account_no).trim()}@${String(companySettings.bank_ifsc).trim().toUpperCase()}.ifsc.npci`
      : '');
  const upiUrl = `upi://pay?pa=${effectiveUpiId}&pn=${merchantName}&am=${netPaidTotal.toFixed(2)}&cu=INR&tn=Order_${order.id}`;
  
  // Decide which QR code image to show
  const isStaticQr = companySettings.bank_qr_type === 'static' && companySettings.bank_static_qr_image;
  const hasBankInfo = !!(companySettings.bank_account_no || companySettings.bank_ifsc || companySettings.bank_upi_id || isStaticQr);
  const showQr = companySettings.bank_show_qr !== false && (!!effectiveUpiId || isStaticQr);
  const qrImageSrc = isStaticQr 
    ? companySettings.bank_static_qr_image 
    : `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(upiUrl)}`;

  // Determine helper text based on configured branding option
  let qrBrandingText = 'Scan with GPay / PhonePe / Paytm / BHIM';
  if (companySettings.bank_upi_provider === 'gpay') {
    qrBrandingText = 'Scan with Google Pay';
  } else if (companySettings.bank_upi_provider === 'phonepe') {
    qrBrandingText = 'Scan with PhonePe';
  } else if (companySettings.bank_upi_provider === 'paytm') {
    qrBrandingText = 'Scan with Paytm';
  } else if (companySettings.bank_upi_provider === 'none') {
    qrBrandingText = 'Scan to Pay via UPI';
  }

  return (
    <div className="bg-[#f1f5f9] min-h-screen py-2 print:bg-white print:py-0">
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            size: A4 portrait;
            margin: 5mm 8mm;
          }
          body {
            background: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          /* Completely hide any outer card borders */
          .print-card {
            border: none !important;
            border-width: 0 !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
          }
          /* Make all internal borders light gray to strip green borders */
          tr, td, th, div, table {
            border-color: #e2e8f0 !important;
          }
          /* Scale logo for print */
          .print-logo {
            height: 40px !important;
            width: auto !important;
          }
          /* Hide floating widgets & reCAPTCHA badge in print/PDF */
          .grecaptcha-badge,
          iframe[title*="reCAPTCHA"],
          .fixed {
            display: none !important;
            visibility: hidden !important;
          }
          /* Ensure everything fits on a single page */
          .print-single-page {
            page-break-inside: avoid !important;
          }
        }
      `}} />
      
      {/* Floating Action Header Toolbar */}
      <div className="max-w-4xl mx-auto mb-2 px-4 flex justify-between items-center print:hidden">
        <a 
          href="/admin/orders" 
          className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 px-3.5 py-1.5 rounded-lg font-medium text-xs border border-slate-700 transition-colors"
        >
          <ArrowLeft size={14} /> Back to Orders
        </a>
        
        <PrintInvoiceButton />
      </div>

      {/* Main Print Layout Wrapper */}
      <div className="max-w-4xl mx-auto bg-white p-4 sm:p-6 rounded-xl shadow-sm border border-gray-100 print-card print:shadow-none print:border-0 print:border-none print:p-0 print-single-page flex flex-col min-h-[275mm] print:min-h-[268mm]">
        
        {/* Top Banner Title */}
        <div className="text-center border-b border-gray-300 pb-1.5 mb-2.5 print:pb-1 print:mb-2">
          <h2 className="text-base sm:text-lg font-extrabold text-gray-950 uppercase tracking-widest print:text-sm">TAX INVOICE</h2>
        </div>

        {/* Invoice Header: Left Company Details (Logo + Info) | Right Supply Details */}
        <div className="flex flex-col sm:flex-row print:flex-row justify-between items-start gap-4 border-b border-gray-300 pb-3 print:pb-2 print:gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {hasLogo && (
              <img 
                src={logoUrl} 
                alt={companySettings.company_name} 
                style={{ height: `${Math.max(logoHeight, 56)}px` }} 
                className="w-auto object-contain max-h-[76px] print-logo print:max-h-[56px] contrast-125 saturate-110 flex-shrink-0"
              />
            )}
            <div className="text-xs text-gray-800 space-y-0.5 leading-snug font-sans print:text-[10.5px] print:space-y-0.5 min-w-0">
              {!hasLogo && (
                <h1 className="text-xl font-serif text-vedicana-green font-bold tracking-tight print:text-lg mb-0.5">
                  {companySettings.company_name}
                </h1>
              )}
              <p><span className="font-semibold text-gray-900">Corporate Office:</span> {companySettings.company_address}</p>
              {companySettings.marketed_by && (
                <p><span className="font-semibold text-gray-900">Marketed By:</span> {companySettings.marketed_by}</p>
              )}
              {companySettings.marketing_office_addr && (
                <p><span className="font-semibold text-gray-900">Marketing Office:</span> {companySettings.marketing_office_addr}</p>
              )}
              <p><span className="font-semibold text-gray-900">Email:</span> {companySettings.company_email} | <span className="font-semibold text-gray-900">Phone:</span> {companySettings.company_phone}</p>
              {companySettings.company_gst && (
                <p className="font-bold text-gray-900 mt-0.5">GSTIN: {companySettings.company_gst}</p>
              )}
            </div>
          </div>
          
          <div className="text-left sm:text-right print:text-right font-sans flex-shrink-0 bg-gray-50/70 sm:bg-transparent px-2.5 py-1.5 sm:p-0 rounded border sm:border-0 border-gray-200 print:text-[10.5px]">
            <div className="text-xs space-y-0.5 print:text-[10.5px] print:space-y-0.5">
              <p className="text-gray-700">Invoice Number: <span className="font-mono text-gray-950 font-bold">{companySettings.invoice_prefix || 'INV-2026-'}{(() => {
                const startNo = companySettings.invoice_start_no !== undefined ? Number(companySettings.invoice_start_no) : 1001;
                return startNo === 0 ? orderSeqNumber : startNo + orderSeqNumber - 1;
              })()}</span></p>
              <p className="text-gray-700">Invoice Date: <span className="text-gray-950 font-medium">{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></p>
              <p className="text-gray-700">Place of Supply: <span className="text-gray-950 font-semibold">{billingState}</span></p>
              <p className="text-gray-700">Payment Status: <span className={`uppercase font-bold text-[11px] ${order.paymentStatus === 'paid' ? 'text-emerald-700' : 'text-amber-700'}`}>{order.paymentStatus}</span></p>
            </div>
          </div>
        </div>

        {/* Billing & Shipping Blocks */}
        <div className="grid grid-cols-1 md:grid-cols-3 print:grid-cols-3 gap-4 py-3 print:py-2 print:gap-2.5 border-b border-gray-300 font-sans print:text-[11px]">
          <div>
            <h3 className="text-[11px] print:text-[10px] uppercase tracking-wider text-gray-700 font-bold mb-1">Billing Address</h3>
            <p className="font-bold text-gray-950 text-sm print:text-xs">{billing.name}</p>
            {billing.company && <p className="text-xs text-gray-800 font-semibold leading-tight">Company: {billing.company}</p>}
            <p className="text-xs text-gray-900 font-semibold font-mono leading-tight">GSTIN: {billing.gst || 'N/A'}</p>
            <p className="text-xs print:text-[11px] text-gray-800 mt-0.5 leading-snug">{billing.address || 'N/A'}</p>
            {billing.city && <p className="text-xs print:text-[11px] text-gray-800 mt-0.5">{billing.city}, {billing.state} - {billing.pincode}</p>}
            <p className="text-xs print:text-[11px] text-gray-900 mt-1 font-semibold">Phone: {billing.phone}</p>
            <p className="text-[11px] print:text-[10px] text-gray-800">Email: {billing.email}</p>
          </div>

          <div>
            <h3 className="text-[11px] print:text-[10px] uppercase tracking-wider text-gray-700 font-bold mb-1">Shipping Address</h3>
            <p className="font-bold text-gray-950 text-sm print:text-xs">{shipping.name}</p>
            {shipping.company && <p className="text-xs text-gray-800 font-semibold leading-tight">Company: {shipping.company}</p>}
            <p className="text-xs text-gray-900 font-semibold font-mono leading-tight">GSTIN: {shipping.gst || 'N/A'}</p>
            <p className="text-xs print:text-[11px] text-gray-800 mt-0.5 leading-snug">{shipping.address || 'N/A'}</p>
            {shipping.city && <p className="text-xs print:text-[11px] text-gray-800 mt-0.5">{shipping.city}, {shipping.state} - {shipping.pincode}</p>}
            <p className="text-xs print:text-[11px] text-gray-900 mt-1 font-semibold">Phone: {shipping.phone}</p>
            <p className="text-[11px] print:text-[10px] text-gray-900 mt-0.5 font-semibold">E-Way Bill: <span className="font-mono">{rawShipping.ewayBill || 'N/A'}</span></p>
          </div>
          
          <div className="bg-gray-50 p-3 print:p-2 rounded-lg border border-gray-200 flex flex-col justify-between">
            <div>
              <h3 className="text-[11px] print:text-[10px] uppercase tracking-wider text-gray-700 font-bold mb-1">Checkout Method</h3>
              <p className="text-xs print:text-[11px] font-semibold text-gray-950 capitalize">{order.paymentMethod === 'razorpay' ? 'Razorpay Gateway (Prepaid)' : 'Cash on Delivery (COD)'}</p>
              {order.paymentId && (
                <p className="text-[10px] text-gray-800 font-mono mt-0.5">Txn ID: {order.paymentId}</p>
              )}
            </div>
            
            <div className="flex items-center gap-1.5 text-xs print:text-[10px] text-emerald-800 font-medium border-t border-gray-200 pt-1.5 print:pt-1 mt-1.5 print:mt-1">
              <ShieldCheck size={13} />
              <span>All Items Checked, Verified and Packed</span>
            </div>
          </div>
        </div>

        {/* Invoice Item Table */}
        <div className="py-3 print:py-2 font-sans flex-1 min-h-[260px] print:min-h-[340px] border-b border-gray-200">
          <table className="w-full text-left border-collapse text-xs print:text-[11px]">
            <thead>
              <tr className="bg-emerald-50 border-b border-emerald-200 text-emerald-950 font-bold uppercase tracking-wider text-[10px]">
                <th className="py-2 px-2 w-1/3 rounded-l-lg">Item Description</th>
                <th className="py-2 px-1 text-center font-bold">HSN</th>
                <th className="py-2 px-1 text-center font-bold">Qty</th>
                <th className="py-2 px-1 text-right font-bold">Taxable Value</th>
                <th className="py-2 px-1 text-right font-bold">GST Rate</th>
                {isIntraState ? (
                  <>
                    <th className="py-2 px-1 text-right font-bold">CGST</th>
                    <th className="py-2 px-1 text-right font-bold">SGST</th>
                  </>
                ) : (
                  <th className="py-2 px-1 text-right font-bold">IGST</th>
                )}
                <th className="py-2 px-2 text-right font-bold rounded-r-lg">Total Net</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-gray-900">
              {invoiceItems.map((item, idx) => (
                <tr key={idx} className="hover:bg-gray-50/30 transition-colors">
                  <td className="py-2 px-2 print:py-1.5">
                    <p className="font-semibold text-gray-950 text-xs print:text-[11px] leading-snug">{item.title}</p>
                    {discount > 0 && (
                      <span className="text-[10px] text-gray-700 block font-normal leading-tight mt-0.5">MRP: ₹{item.unitPriceInclusive.toFixed(2)} (coupon discounted)</span>
                    )}
                  </td>
                  <td className="py-2 px-1 print:py-1.5 text-center font-mono text-gray-900">{item.hsn}</td>
                  <td className="py-2 px-1 print:py-1.5 text-center font-mono text-gray-900">{item.qty}</td>
                  <td className="py-2 px-1 print:py-1.5 text-right font-mono text-gray-900">₹{item.taxableValue.toFixed(2)}</td>
                  <td className="py-2 px-1 print:py-1.5 text-right font-mono text-gray-900">{item.taxRate}%</td>
                  {isIntraState ? (
                    <>
                      <td className="py-2 px-1 print:py-1.5 text-right font-mono text-gray-800">
                        ₹{item.cgst.toFixed(2)}
                        <span className="text-[9px] print:text-[8px] text-gray-700 block font-sans leading-none">({item.taxRate / 2}%)</span>
                      </td>
                      <td className="py-2 px-1 print:py-1.5 text-right font-mono text-gray-800">
                        ₹{item.sgst.toFixed(2)}
                        <span className="text-[9px] print:text-[8px] text-gray-700 block font-sans leading-none">({item.taxRate / 2}%)</span>
                      </td>
                    </>
                  ) : (
                    <td className="py-2 px-1 print:py-1.5 text-right font-mono text-gray-800">
                      ₹{item.igst.toFixed(2)}
                      <span className="text-[9px] print:text-[8px] text-gray-700 block font-sans leading-none">({item.taxRate}%)</span>
                    </td>
                  )}
                  <td className="py-2 px-2 print:py-1.5 text-right font-mono font-bold text-gray-950">₹{item.netItemSubtotalInclusive.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Summary */}
        <div className="grid grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4 print:gap-3 border-t border-gray-300 pt-3 print:pt-2 font-sans">
          
          {/* Left Column: Tax & Banking */}
          <div className="space-y-2.5">
            {/* GST breakdown summary */}
            <div className="bg-gray-50 p-2.5 print:p-2 rounded-lg border border-gray-200 text-xs print:text-[10px] space-y-1 print:space-y-0.5">
              <h4 className="text-[10px] print:text-[9px] font-bold text-gray-700 uppercase tracking-wider">GST Tax Summary Breakdown</h4>
              <div className="text-xs print:text-[10.5px] space-y-0.5 font-mono text-gray-800">
                <div className="flex justify-between">
                  <span>Total Taxable Amount:</span>
                  <span className="text-gray-950 font-medium">₹{totalTaxableValue.toFixed(2)}</span>
                </div>
                {isIntraState ? (
                  <>
                    <div className="flex justify-between">
                      <span>Central GST (CGST):</span>
                      <span className="text-gray-950 font-medium">₹{totalCGST.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>State GST (SGST):</span>
                      <span className="text-gray-950 font-medium">₹{totalSGST.toFixed(2)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between">
                    <span>Integrated GST (IGST):</span>
                    <span className="text-gray-950 font-medium">₹{totalIGST.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-gray-300 pt-1 text-gray-950 font-bold">
                  <span>Total Tax Collected:</span>
                  <span>₹{totalTaxAmount.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Banking Details & UPI QR Code */}
            {hasBankInfo && (
              <div className="bg-gray-50 p-2.5 print:p-2 rounded-lg border border-gray-200 flex items-center justify-between gap-2">
                <div className="text-[11px] print:text-[10px] space-y-0.5 text-gray-900">
                  <h4 className="text-[10px] print:text-[9px] font-bold text-gray-700 uppercase tracking-wider mb-0.5">Bank Payment Details</h4>
                  {companySettings.bank_name && <p className="text-gray-950"><span className="font-semibold text-gray-700">Bank:</span> {companySettings.bank_name}</p>}
                  {companySettings.bank_account_name && <p className="text-gray-950"><span className="font-semibold text-gray-700">A/C Name:</span> {companySettings.bank_account_name}</p>}
                  {companySettings.bank_account_no && <p className="text-gray-950 font-mono"><span className="font-semibold text-gray-700 font-sans">A/C No:</span> {companySettings.bank_account_no}</p>}
                  {companySettings.bank_ifsc && <p className="text-gray-950 font-mono"><span className="font-semibold text-gray-700 font-sans">IFSC:</span> {companySettings.bank_ifsc}</p>}
                  {companySettings.bank_upi_id && <p className="text-gray-950"><span className="font-semibold text-gray-700">UPI ID:</span> <span className="font-mono">{companySettings.bank_upi_id}</span></p>}
                </div>
                
                {showQr && (
                  <div className="flex flex-col items-center gap-0.5 bg-white p-1.5 rounded-md border border-gray-200">
                    <img src={qrImageSrc} alt="Payment QR Code" className="w-[76px] h-[76px] print:w-[60px] print:h-[60px] object-contain" />
                    <span className="text-[8px] print:text-[7px] font-bold text-gray-800 tracking-wider uppercase">{qrBrandingText}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Checkout Totals */}
          <div className="flex flex-col items-end justify-between space-y-2 print:space-y-1.5 text-xs print:text-[11px]">
            <div className="w-full flex flex-col items-end space-y-1.5 print:space-y-1">
              <div className="w-full flex justify-between max-w-[260px] text-gray-800">
                <span>Subtotal (MRP Incl. GST):</span>
                <span className="font-mono text-gray-950 font-semibold">₹{rawSubtotal.toFixed(2)}</span>
              </div>
              {discount > 0 && (
                <div className="w-full flex justify-between max-w-[260px] text-emerald-700 font-semibold">
                  <span>Discount Applied ({order.couponCode || 'Promo'}):</span>
                  <span className="font-mono">- ₹{discount.toFixed(2)}</span>
                </div>
              )}
              <div className="w-full flex justify-between max-w-[260px] text-gray-800">
                <span>Shipping Charges:</span>
                <span className="font-mono text-gray-950 font-semibold">
                  {shippingFee > 0 ? `₹${shippingFee.toFixed(2)}` : 'Free'}
                </span>
              </div>
              <div className="w-full flex justify-between max-w-[260px] border-t border-gray-300 pt-1.5 print:pt-1 text-sm print:text-xs font-bold text-gray-950 leading-none">
                <span>Grand Total:</span>
                <span className="font-mono text-vedicana-green text-base print:text-sm">₹{netPaidTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Terms and Conditions block */}
            {companySettings.terms_conditions && (
              <div className="w-full max-w-[260px] mt-2.5 print:mt-1.5 text-left border border-gray-200 bg-gray-50 p-2.5 print:p-2 rounded-lg text-[10px] print:text-[9px] text-gray-800 leading-snug">
                <p className="font-bold text-gray-700 uppercase tracking-wider mb-1 text-[9.5px] print:text-[8.5px]">Terms & Conditions</p>
                <div className="whitespace-pre-line font-sans text-gray-900">
                  {companySettings.terms_conditions}
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Footer Notes */}
        <div className="border-t border-gray-300 pt-3 print:pt-2 mt-4 print:mt-3 flex flex-col sm:flex-row justify-between items-center sm:items-end gap-3 text-[11px] print:text-[9.5px] font-sans">
          <div className="text-center sm:text-left text-gray-800 leading-relaxed space-y-0.5 max-w-[500px]">
            <p className="font-semibold text-gray-950">
              {companySettings.invoice_footer_line1 || `Thank you for supporting organic wellness with ${companySettings.company_name}.`}
            </p>
            <p className="text-gray-800">
              {companySettings.invoice_footer_line2 || 'This is a computer-generated Tax Invoice and does not require a physical signature.'}
            </p>
          </div>
          {companySettings.authorized_signature && (
            <div className="text-center sm:text-right flex flex-col items-center sm:items-end space-y-0.5 print:space-y-0">
              <span className="text-[9px] print:text-[8px] text-gray-800 font-bold uppercase tracking-wider">For {companySettings.company_name}</span>
              <img 
                src={companySettings.authorized_signature} 
                alt="Authorized Signature" 
                className="h-[36px] print:h-[28px] w-auto object-contain mix-blend-multiply" 
              />
              <span className="text-[10px] print:text-[9px] text-gray-950 font-bold border-t border-gray-300 pt-0.5 block">Authorized Signatory</span>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
