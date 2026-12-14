import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import {
  acquirePrintModalLock,
  releasePrintModalLock,
  printWithDocumentTitle
} from '../utils/printModal';

export default function ProFormaInvoiceModal({
  onClose,
  initialTier = 'MONTHLY',
  initialUnits = 1,
  initialCompany = 'Partner Institution / Corporate Sponsor',
  initialContact = 'Corporate Partnerships Officer',
  initialEmail = '',
  initialInvoiceNo = '',
  exchangeRate = 1500
}) {
  const [companyName, setCompanyName] = useState(initialCompany);
  const [billingContact, setBillingContact] = useState(initialContact);
  const [billingEmail, setBillingEmail] = useState(initialEmail || 'billing@partner-org.com');
  const [billingCountry, setBillingCountry] = useState('Nigeria');
  const [selectedTier, setSelectedTier] = useState(initialTier);
  const [durationUnits, setDurationUnits] = useState(Math.max(1, Number(initialUnits) || 1));
  const [invoiceNumber] = useState(
    () => initialInvoiceNo || `PAS-INV-2027-${Math.floor(10000 + Math.random() * 90000)}`
  );
  const [dates] = useState(() => ({
    issue: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    due: new Date(Date.now() + 14 * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  }));

  useEffect(() => {
    acquirePrintModalLock();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      releasePrintModalLock();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const tiers = {
    HOURLY: {
      name: 'Hourly Spotlight Placement',
      usd: 2,
      unit: 'hour',
      desc: 'Targeted daily UTC hour-window display across Hero Billboard, Directory Sidebar, or Scholar Feed'
    },
    DAILY: {
      name: 'Daily Showcase Placement',
      usd: 15,
      unit: 'day',
      desc: 'Continuous 24-hour multi-day exposure across selected platform placements'
    },
    WEEKLY: {
      name: 'Weekly Campaign Placement',
      usd: 80,
      unit: 'week',
      desc: 'Uninterrupted 7-day placement across Hero Billboard, Directory Sidebar, or Scholar Feed'
    },
    MONTHLY: {
      name: 'Monthly Premium Placement',
      usd: 250,
      unit: 'month',
      desc: '30-day flagship placement with editorial priority review'
    },
    YEARLY: {
      name: 'Annual Flagship Partner Placement',
      usd: 2400,
      unit: 'year',
      desc: '365-day continuous partner listing across Hero Billboard and Directory Sidebar placements'
    }
  };

  const currentTier = tiers[selectedTier] || tiers.MONTHLY;
  const totalUsd = Number((currentTier.usd * Math.max(1, Number(durationUnits) || 1)).toFixed(2));
  const ngnEquivalent = Math.round(totalUsd * (Number(exchangeRate) || 1500)).toLocaleString();

  const handleExport = () => {
    printWithDocumentTitle(`Pan-African_Scholars_Invoice_${invoiceNumber}`);
  };

  return createPortal(
    <div
      data-printable-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs overflow-y-auto print:p-0 print:bg-white"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white border border-slate-300 shadow-2xl my-auto print:m-0 print:max-h-none print:overflow-visible print:border-none print:shadow-none print:w-full">
        {/* Screen-only toolbar */}
        <div className="bg-slate-900 text-white px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 print:hidden sticky top-0 z-20">
          <span className="text-xs sm:text-sm font-semibold tracking-wide">
            Pro-Forma Invoice · <span className="font-mono">{invoiceNumber}</span>
          </span>

          <div className="flex items-center space-x-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="px-4 py-1.5 rounded-lg bg-coral-600 hover:bg-coral-500 text-white text-xs font-bold transition"
            >
              Export
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Screen-only editable fields */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs print:hidden">
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Plan</label>
            <select
              aria-label="Select invoice plan"
              value={selectedTier}
              onChange={(e) => setSelectedTier(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 font-semibold text-slate-800 bg-white"
            >
              <option value="HOURLY">Hourly ($2/hr)</option>
              <option value="DAILY">Daily ($15/day)</option>
              <option value="WEEKLY">Weekly ($80/wk)</option>
              <option value="MONTHLY">Monthly ($250/mo)</option>
              <option value="YEARLY">Annual ($2,400/yr)</option>
            </select>
          </div>
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Qty ({currentTier.unit}s)</label>
            <input
              type="number"
              min="1"
              max="30"
              value={durationUnits}
              onChange={(e) => setDurationUnits(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full px-2.5 py-1.5 border border-slate-300 font-medium text-slate-800 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Organization</label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 font-medium text-slate-800 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Contact Email</label>
            <input
              type="email"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 font-medium text-slate-800 bg-white"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-600 block mb-1">Country</label>
            <input
              type="text"
              value={billingCountry}
              onChange={(e) => setBillingCountry(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-300 font-medium text-slate-800 bg-white"
            />
          </div>
        </div>

        {/* Classic Formal Printable Invoice */}
        <div className="p-8 sm:p-12 space-y-8 bg-white text-slate-900 print:p-6">
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b-2 border-slate-900 pb-6">
            <div className="flex items-start space-x-4">
              <img
                src="/logo-landscape-navy.png"
                alt="Pan-African Scholars"
                width="190"
                height="66"
                className="h-10 w-auto object-contain shrink-0"
              />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-widest text-slate-700">
                  Pan-African Scholars Platform
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Advertising &amp; Institutional Partnerships
                </p>
                <p className="text-xs text-slate-600 font-mono">support@panafricanscholars.com</p>
              </div>
            </div>

            <div className="text-left sm:text-right space-y-1 text-xs">
              <h1 className="text-xl font-serif font-bold tracking-wide text-slate-900 uppercase">
                Pro-Forma Invoice
              </h1>
              <p className="font-mono text-slate-800">
                <strong>No:</strong> {invoiceNumber}
              </p>
              <p className="text-slate-600">
                <strong>Issued:</strong> {dates.issue}
              </p>
              <p className="text-slate-600">
                <strong>Due:</strong> {dates.due}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="border border-slate-300 p-4 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Billed To
              </span>
              <p className="font-bold text-slate-900 text-sm">{companyName}</p>
              <p className="text-slate-700">Attn: {billingContact}</p>
              <p className="text-slate-700">{billingCountry}</p>
              <p className="text-slate-600 font-mono">{billingEmail}</p>
            </div>

            <div className="border border-slate-300 p-4 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Settlement Methods
              </span>
              <p className="text-slate-800">
                <strong>1. Online Checkout:</strong> Instant card / bank settlement via Paystack during campaign booking (Ref: {invoiceNumber}).
              </p>
              <p className="text-slate-700">
                <strong>2. Direct Wire / Invoice Remittance:</strong> Verified bank remittance instructions are issued upon written confirmation from{' '}
                <span className="font-mono">support@panafricanscholars.com</span>.
              </p>
            </div>
          </div>

          <table className="w-full text-left border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-[10px] font-bold uppercase tracking-wider text-slate-800">
                <th className="py-3 px-4 border-r border-slate-300">Description</th>
                <th className="py-3 px-4 border-r border-slate-300 text-center">Duration</th>
                <th className="py-3 px-4 border-r border-slate-300 text-right">Unit Rate (USD)</th>
                <th className="py-3 px-4 text-right">Line Total (USD)</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="py-4 px-4 border-r border-slate-200 space-y-1">
                  <p className="font-bold text-slate-900">{currentTier.name}</p>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{currentTier.desc}</p>
                </td>
                <td className="py-4 px-4 border-r border-slate-200 text-center font-semibold text-slate-800">
                  {durationUnits} {currentTier.unit}
                  {durationUnits > 1 ? 's' : ''}
                </td>
                <td className="py-4 px-4 border-r border-slate-200 text-right font-mono">
                  ${currentTier.usd.toLocaleString()}.00
                </td>
                <td className="py-4 px-4 text-right font-mono font-bold text-slate-900">
                  ${totalUsd.toLocaleString()}.00
                </td>
              </tr>
            </tbody>
          </table>

          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-t-2 border-slate-900 pt-5">
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-semibold text-slate-800">Currency &amp; Settlement Notes</p>
              <p>Reference NGN conversion rate: ₦1,500 / $1.00 USD</p>
            </div>
            <div className="text-left sm:text-right border border-slate-300 bg-slate-50 px-5 py-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                Total Payable
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 block">
                ${totalUsd.toLocaleString()}.00 USD
              </span>
              <span className="text-xs font-mono text-slate-700 block">
                Approx. ₦{ngnEquivalent} NGN
              </span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 text-[11px] text-slate-600 space-y-1">
            <p className="font-bold text-slate-800">Advertising Terms Notice</p>
            <p className="leading-relaxed">
              Subject to Pan-African Scholars Advertising Terms and Conditions (https://www.panafricanscholars.com/terms). All sponsorships and advertisements require editorial acceptance prior to publication.
            </p>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
