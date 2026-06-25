// girocode.js — pure EPC069-12 GiroCode logic. No DOM. Exposed as global `GiroCode`.
(function (root) {
  'use strict';

  const MAX_NAME = 70;
  const MAX_PURPOSE = 140;
  const MIN_AMOUNT = 0.01;
  const MAX_AMOUNT = 999999999.99;

  function normalizeIban(raw) {
    return String(raw || '').replace(/\s+/g, '').toUpperCase();
  }

  // Returns EPC field-8 content ("EUR42.50") or "" when empty/zero/invalid/out-of-range.
  // Accepts German ("1.234,56") and English ("1,234.56") grouping: the LAST '.' or ','
  // is treated as the decimal separator, any earlier separators are thousands groupers.
  function normalizeAmount(raw) {
    const s = String(raw == null ? '' : raw).trim().replace(/\s/g, '');
    if (s === '') return '';
    if (!/^[0-9.,]+$/.test(s)) return '';            // digits + separators only
    const decPos = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
    let intPart, frac;
    if (decPos === -1) { intPart = s; frac = ''; }
    else {
      intPart = s.slice(0, decPos).replace(/[.,]/g, ''); // strip thousands separators
      frac = s.slice(decPos + 1).replace(/[.,]/g, '');
    }
    if (!/^\d+$/.test(intPart) || !/^\d*$/.test(frac)) return '';
    const n = Number(intPart + (frac ? '.' + frac : ''));
    if (!isFinite(n) || n < MIN_AMOUNT || n > MAX_AMOUNT) return '';
    return 'EUR' + n.toFixed(2);
  }

  // ISO 13616 IBAN check: structure + mod-97 == 1. Returns true for a valid IBAN.
  function validateIban(raw) {
    const iban = normalizeIban(raw);
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false; // 15..34 total
    const rearranged = iban.slice(4) + iban.slice(0, 4);
    // A=10 .. Z=35; process in chunks to avoid BigInt.
    let remainder = 0;
    for (const ch of rearranged) {
      const v = ch >= 'A' && ch <= 'Z' ? ch.charCodeAt(0) - 55 : ch;
      remainder = Number(remainder + String(v)) % 97;
    }
    return remainder === 1;
  }

  function formatIbanGroups(iban) {
    return normalizeIban(iban).replace(/(.{4})/g, '$1 ').trim();
  }

  // "EUR42.50" -> "42,50 €"; "" -> "".
  function formatAmountDisplay(field) {
    if (!field) return '';
    const value = field.replace(/^EUR/, '');
    return value.replace('.', ',') + ' €';
  }

  function buildPayload(input) {
    const name = String(input.name || '').trim();
    const iban = normalizeIban(input.iban);
    if (!name) throw new Error('Empfängername fehlt');
    if (!iban) throw new Error('IBAN fehlt');
    const fields = [
      'BCD',                                  // 1 service tag
      '002',                                  // 2 version
      '1',                                    // 3 charset = UTF-8
      'SCT',                                  // 4 identification
      '',                                     // 5 BIC (empty, optional in EEA v002)
      name.slice(0, MAX_NAME),                // 6 recipient name
      iban,                                   // 7 IBAN
      normalizeAmount(input.amountRaw),       // 8 amount or blank
      '',                                     // 9 purpose code
      '',                                     // 10 structured reference
      String(input.purpose || '').slice(0, MAX_PURPOSE), // 11 remittance (free)
      ''                                      // 12 note
    ];
    return fields.join('\n');
  }

  function payloadByteLength(payload) {
    return new TextEncoder().encode(payload).length;
  }

  root.GiroCode = {
    normalizeIban, validateIban, normalizeAmount, formatIbanGroups,
    formatAmountDisplay, buildPayload, payloadByteLength,
    MAX_PURPOSE: MAX_PURPOSE
  };
})(typeof window !== 'undefined' ? window : this);
