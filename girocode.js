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
  function normalizeAmount(raw) {
    const s = String(raw == null ? '' : raw).trim().replace(',', '.');
    if (s === '') return '';
    if (!/^\d+(\.\d+)?$/.test(s)) return '';
    const n = Number(s);
    if (!isFinite(n) || n < MIN_AMOUNT || n > MAX_AMOUNT) return '';
    return 'EUR' + n.toFixed(2);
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
    normalizeIban, normalizeAmount, formatIbanGroups,
    formatAmountDisplay, buildPayload, payloadByteLength,
    MAX_PURPOSE: MAX_PURPOSE
  };
})(typeof window !== 'undefined' ? window : this);
