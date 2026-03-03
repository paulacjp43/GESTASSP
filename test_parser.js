const fs = require('fs');
const investsus = fs.readFileSync('sample_investsus.txt', 'utf8');
const investsus2 = fs.readFileSync('sample_investsus_2.txt', 'utf8');
const transfergov = fs.readFileSync('sample_transfergov.txt', 'utf8');

function parseMoneyValue(str) {
    if (!str) return 0;
    return parseFloat(str.replace(/R\$\s*/g, '').replace(/\./g, '').replace(',', '.').trim()) || 0;
}
function extractFirst(text, pattern, group = 1) {
    const match = text.match(pattern);
    return match?.[group]?.trim() || '';
}

console.log('=== INVESTSUS 1 ===');
let pn = extractFirst(investsus, /(\d{14,20})\s+N.{0,3}\s*da\s*Proposta/i);
console.log('Proposta:', pn || 'NOT FOUND');
const m1 = investsus.match(/cadastrado\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)\s+PROPOSTA/i);
console.log('Município:', m1 ? m1[1].trim() : 'NOT FOUND');
let o1 = extractFirst(investsus, /Objeto\s+([\s\S]+?)\s+Composi/i);
if (o1) o1 = o1.replace(/\s+/g, ' ').trim();
console.log('Objeto:', o1 || 'NOT FOUND');
console.log('Valor:', parseMoneyValue(extractFirst(investsus, /Valor\s+da\s+Proposta:\s*R\$\s*([\d.,]+)/i)));
console.log('Vínculo:', investsus.match(/PROPOSTA DE CUSTEIO (MAC|PAP)/i)?.[1] || 'NOT FOUND');

console.log('\n=== INVESTSUS 2 ===');
let pn2 = extractFirst(investsus2, /(\d{14,20})\s+N.{0,3}\s*da\s*Proposta/i);
console.log('Proposta:', pn2 || 'NOT FOUND');
const m2 = investsus2.match(/cadastrado\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)\s+PROPOSTA/i);
console.log('Município:', m2 ? m2[1].trim() : 'NOT FOUND');
console.log('Valor:', parseMoneyValue(extractFirst(investsus2, /Valor\s+da\s+Proposta:\s*R\$\s*([\d.,]+)/i)));

console.log('\n=== TRANSFEREGOV ===');
console.log('Proposta:', extractFirst(transfergov, /N.{1,3}\/?\s*ANO\s*DA\s*PROPOSTA:\s*([0-9\/]+)/i));
let o2 = extractFirst(transfergov, /OBJETO:\s*(.+?)(?:\s+CARACTERIZA)/is);
if (o2) o2 = o2.replace(/\s+/g, ' ').trim();
console.log('Objeto:', o2);

// Município: CÓDIGO MUNICÍPIO or RAZÃO SOCIAL
const codMun = transfergov.match(/C[ÓO]DIGO\s+MUNIC[ÍI]PIO:[\s\S]*?(\d{3,4})\s*-\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)(?:\s+un\b|\s+PB\b|\s+Página)/i);
console.log('Município (cod):', codMun ? codMun[2].trim() : 'NOT FOUND');
const razao = transfergov.match(/RAZ[ÃA]O\s+SOCIAL[^:]*:\s*MUNICIPIO\s+DE\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+)/i);
console.log('Município (razao):', razao ? razao[1].trim() : 'NOT FOUND');

// Values - sequential R$ extraction
const valSection = transfergov.match(/VALOR\s+GLOBAL:[\s\S]*?VIG[ÊE]NCIA/i);
if (valSection) {
    const allVals = [...valSection[0].matchAll(/R\$\s*([\d.,]+)/g)].map(m => parseMoneyValue(m[1]));
    console.log('All R$ values in section:', allVals);
    console.log('Valor Global:', allVals[0], 'Contrapartida:', allVals[1]);
    console.log('Repasse (calculado):', allVals[0] - allVals[1]);
}

console.log('Ministério:', extractFirst(transfergov, /TRANSFEREGOV\s+(Minist[\s\S]+?)(?:\s+N.{0,3}\s*\/)/i));
