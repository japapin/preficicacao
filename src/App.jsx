import React, { useState, useCallback } from 'react';
import { Calculator, Plus, Trash2, Loader2, ClipboardPaste, ExternalLink, Download, Eraser } from 'lucide-react';
import { supabase } from './supabaseClient';
import * as XLSX from 'xlsx';

const parseNum = (val) => {
  if (!val && val !== 0) return 0;
  if (typeof val === 'number') return val;
  return parseFloat(val.toString().replace(',', '.')) || 0;
};

const formatCurrency = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
const formatPercent = (val) => `${(val || 0).toFixed(2)}%`;

function App() {
  const [rows, setRows] = useState([]);
  const [bulkInput, setBulkInput] = useState('');
  const [pricingMode, setPricingMode] = useState('Amazon'); // 'Amazon' ou 'Geral'

  const addRow = () => {
    setRows([...rows, { 
      id: Date.now(), sku: '', nome: '', gestor: '', cmv: 0, pisCofins: 9.25, icms: 9, 
      precoAcao: 0, rebate: 0, comissao: 6, asin: '', precoAmazon: null, loading: false 
    }]);
  };

  const removeRow = (id) => {
    setRows(rows.filter(r => r.id !== id));
  };

  const updateRow = (id, field, value) => {
    setRows(currentRows => currentRows.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const clearTable = () => {
    setRows([]);
    setBulkInput('');
  };



  const fetchSkuData = async (id, skuStr) => {
    if (!skuStr) return;
    
    updateRow(id, 'loading', true);
    
    try {
      const parsedSku = parseInt(skuStr, 10);
      if (isNaN(parsedSku)) {
        setRows(currentRows => currentRows.map(r => r.id === id ? { ...r, nome: 'SKU Inválido', loading: false } : r));
        return;
      }

      // 1. Busca rápida e simultânea nas suas duas tabelas
      const [pricingRes, asinRes] = await Promise.all([
        supabase.from('pricing').select('*').eq('Codigo', parsedSku).single(),
        supabase.from('asins').select('asin').eq('sku', String(parsedSku)).single()
      ]);
        
      if (pricingRes.error) {
         if (pricingRes.error.code === 'PGRST116') throw new Error('Não encontrado no banco');
         throw pricingRes.error;
      }
      
      const pricingData = pricingRes.data;
      const foundAsin = asinRes.data ? asinRes.data.asin : '';

      // 2. Atualiza a tela imediatamente com os seus dados (Sensação de instantâneo)
      if (pricingData) {
        const pis = parseNum(pricingData.PIS);
        const cofins = parseNum(pricingData.COFINS);
        const fetchedCmv = parseNum(pricingData.CMV);
        const fetchedIcms = parseNum(pricingData.ICMS);
        
        // Tentativa robusta de extrair o Gestor (coluna 1)
        let gestorName = pricingData.Gestor || pricingData.gestor || pricingData.GESTOR;
        if (!gestorName && Object.keys(pricingData).length > 0) {
           gestorName = pricingData[Object.keys(pricingData)[0]];
        }
        if (!gestorName) gestorName = 'N/A';
        
        setRows(currentRows => currentRows.map(r => {
          if (r.id === id) {
            let finalPrecoAcao = r.precoAcao;
            
            // Precificação Reversa: Se o usuário colou um MBL Alvo, calcula o Preço Ideal
            if (r.mblAlvo !== null && r.mblAlvo !== undefined) {
               const impostosPerc = (pis + cofins + fetchedIcms) / 100;
               // Fórmula: Preço = CMV / [ (1 - Impostos%) * (1 - (MBL% + Comissao%) / 100) ]
               const denom = (1 - impostosPerc) * (1 - (r.mblAlvo + r.comissao) / 100);
               if (denom > 0) {
                 finalPrecoAcao = fetchedCmv / denom;
               }
            }
            
            return {
              ...r,
              nome: pricingData.Produto || 'Sem nome',
              gestor: gestorName,
              cmv: fetchedCmv,
              pisCofins: pis + cofins,
              icms: fetchedIcms,
              asin: foundAsin,
              precoAcao: finalPrecoAcao,
              loading: false
            };
          }
          return r;
        }));
      }

    } catch (err) {
      console.error(err);
      setRows(currentRows => currentRows.map(r => r.id === id ? {
        ...r,
        nome: err.message || 'Erro de conexão',
        loading: false
      } : r));
    }
  };

  const handleBulkPaste = () => {
    if (!bulkInput.trim()) return;
    
    // Divide o texto por quebra de linha
    const lines = bulkInput.split('\n').filter(line => line.trim().length > 0);
    if (lines.length === 0) return;

    const newRows = lines.map((line, index) => {
      // Divide EXCLUSIVAMENTE por Tabulação ou Ponto e Virgula (Padrão Excel/CSV).
      // A vírgula (,) foi removida do split para não quebrar preços como 2599,90.
      const cols = line.split(/\t|;/).map(c => c.trim());
      
      const skuStr = cols[0];
      
      let parsedPreco = 0;
      let parsedComissao = 6;
      let parsedMblAlvo = null;
      
      // Função robusta de conversão de moeda/percentual europeia para float
      const cleanNumber = (str) => {
        if (!str) return null;
        let limpo = str.replace(/R\$/gi, '').replace(/%/g, '').replace(/\s+/g, '');
        // Se tem ponto E virgula (Ex: 2.599,90), remove os pontos de milhar
        if (limpo.includes(',') && limpo.includes('.')) {
           limpo = limpo.replace(/\./g, '').replace(',', '.');
        } else if (limpo.includes(',')) {
           // Se só tem vírgula, assume que é o separador decimal
           limpo = limpo.replace(',', '.');
        }
        const num = parseFloat(limpo);
        return isNaN(num) ? null : num;
      };

      if (cols[1]) {
        const val = cleanNumber(cols[1]);
        if (val !== null) parsedPreco = val;
      }
      if (cols[2]) {
        const val = cleanNumber(cols[2]);
        if (val !== null) parsedComissao = val;
      }
      if (cols[3]) {
        const val = cleanNumber(cols[3]);
        if (val !== null) parsedMblAlvo = val;
      }

      return {
        id: Date.now() + index,
        sku: skuStr,
        nome: '',
        gestor: '',
        cmv: 0,
        pisCofins: 9.25,
        icms: 9,
        precoAcao: parsedPreco,
        rebate: 0,
        comissao: parsedComissao,
        mblAlvo: parsedMblAlvo,
        asin: '',
        precoAmazon: null,
        loading: true
      };
    });

    setRows(prev => [...prev, ...newRows]);
    setBulkInput('');

    newRows.forEach(row => {
      fetchSkuData(row.id, row.sku);
    });
  };

  const exportToExcel = () => {
    if (rows.length === 0) return;
    
    // Tratamento dos dados para a tabela
    const dataToExport = rows.map(row => {
      const novoCmv = row.cmv - row.rebate;
      const impostosPerc = (row.pisCofins + row.icms) / 100;
      const impostosRs = row.precoAcao * impostosPerc;
      const receitaLiquida = row.precoAcao - impostosRs;
      const margemBrutaRs = receitaLiquida - novoCmv;
      const margemBrutaPerc = receitaLiquida > 0 ? (margemBrutaRs / receitaLiquida) * 100 : 0;
      const mblPerc = margemBrutaPerc - row.comissao;
      
      const rowData = {
        'SKU': row.sku,
        'Descrição': row.nome,
        'Gestor': row.gestor,
      };

      if (pricingMode === 'Amazon') {
         rowData['ASIN'] = row.asin;
         rowData['Link Amazon'] = row.asin ? `https://www.amazon.com.br/dp/${row.asin}` : 'N/A';
      }

      rowData['CMV'] = formatCurrency(row.cmv);
      rowData['Preço AÇÃO'] = formatCurrency(row.precoAcao);
      rowData['Rebate'] = formatCurrency(row.rebate);
      rowData['Comissão'] = formatPercent(row.comissao);
      rowData['Impostos'] = formatCurrency(impostosRs);
      rowData['Receita Líquida'] = formatCurrency(receitaLiquida);
      rowData['MBL'] = formatPercent(mblPerc);

      return rowData;
    });

    const worksheet = XLSX.utils.json_to_sheet(dataToExport);
    
    // Auto-ajuste da largura das colunas
    const objectMaxLength = []; 
    for (let i = 0; i < dataToExport.length; i++) {
      const value = Object.values(dataToExport[i]);
      for (let j = 0; j < value.length; j++) {
        if (typeof value[j] === "number") {
          objectMaxLength[j] = 10;
        } else {
          const l = value[j] ? value[j].toString().length : 0;
          objectMaxLength[j] = objectMaxLength[j] >= l ? objectMaxLength[j] : l;
        }
      }
    }
    
    // Considera os tamanhos dos cabeçalhos
    const headers = Object.keys(dataToExport[0]);
    for(let j=0; j<headers.length; j++) {
      const l = headers[j].length;
      objectMaxLength[j] = objectMaxLength[j] >= l ? objectMaxLength[j] : l;
    }
    
    worksheet['!cols'] = objectMaxLength.map(w => ({ width: w + 2 }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Simulador');
    XLSX.writeFile(workbook, 'Simulador_Margem_Liquida.xlsx');
  };

  return (
    <div className="app-container">
      <header className="header">
        <div>
          <h1>Simulador Margem líquida</h1>
        </div>
        <div className="header-actions">
          <button className="btn btn-success" onClick={exportToExcel}>
            <Download size={16} /> Exportar Excel
          </button>
        </div>
      </header>

      <div className="bulk-paste-container">
        <textarea 
          placeholder="Copie do Excel e cole aqui: SKU | Preço | Comissão | MBL Alvo..."
          value={bulkInput}
          onChange={(e) => setBulkInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleBulkPaste();
            }
          }}
        />
        <button className="btn btn-primary" onClick={handleBulkPaste}>
          <ClipboardPaste size={16} /> Processar Lote
        </button>
      </div>

      <div className="action-bar" style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ fontWeight: '600', color: 'var(--text-secondary)' }}>Canal de Precificação:</span>
          <button 
            className={`btn ${pricingMode === 'Amazon' ? 'btn-primary' : ''}`} 
            onClick={() => setPricingMode('Amazon')}
            style={pricingMode !== 'Amazon' ? { backgroundColor: 'var(--bg-surface)' } : {}}
          >
            Amazon
          </button>
          <button 
            className={`btn ${pricingMode === 'Geral' ? 'btn-primary' : ''}`} 
            onClick={() => setPricingMode('Geral')}
            style={pricingMode !== 'Geral' ? { backgroundColor: 'var(--bg-surface)' } : {}}
          >
            Geral
          </button>
        </div>
        
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn" onClick={addRow}>
            <Plus size={16} /> Adicionar Linha Manual
          </button>
          <button className="btn btn-danger" onClick={clearTable}>
            <Eraser size={16} /> Limpar Tabela
          </button>
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>SKU (Código)</th>
              <th style={{ minWidth: '150px' }}>Descrição</th>
              <th>Gestor</th>
              {pricingMode === 'Amazon' && (
                 <th style={{ backgroundColor: '#fff7ed', borderLeft: '1px solid var(--border)', borderRight: '1px solid var(--border)' }}>ASIN / Link Amazon</th>
              )}
              <th>CMV</th>
              <th style={{ backgroundColor: '#f1f5f9' }}>Preço AÇÃO</th>
              <th>Rebate</th>
              <th>Comissão %</th>
              <th>Impostos R$</th>
              <th>Receita Líq.</th>
              <th>MBL %</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan="11" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                  Cole SKUs acima ou adicione uma linha manual para começar as simulações e buscas.
                </td>
              </tr>
            )}
            
            {rows.map(row => {
              const novoCmv = row.cmv - row.rebate;
              const impostosPerc = (row.pisCofins + row.icms) / 100;
              const impostosRs = row.precoAcao * impostosPerc;
              const receitaLiquida = row.precoAcao - impostosRs;
              const margemBrutaRs = receitaLiquida - novoCmv;
              const margemBrutaPerc = receitaLiquida > 0 ? (margemBrutaRs / receitaLiquida) * 100 : 0;
              const mblPerc = margemBrutaPerc - row.comissao;

              return (
                <tr key={row.id}>
                  
                  <td>
                    <div style={{ position: 'relative' }}>
                      <input 
                        type="text" 
                        className="form-control" 
                        style={{ width: '90px' }}
                        placeholder="12345"
                        value={row.sku}
                        onChange={(e) => updateRow(row.id, 'sku', e.target.value)}
                        onBlur={(e) => fetchSkuData(row.id, e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && fetchSkuData(row.id, e.target.value)}
                      />
                      {row.loading && <div style={{ position: 'absolute', right: 8, top: 8 }}><Loader2 size={14} className="spinner" /></div>}
                    </div>
                  </td>

                  <td style={{ maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {row.nome ? (
                       <span className={row.nome.includes('Não encontrado') || row.nome.includes('Erro') ? 'text-danger' : ''} title={row.nome}>
                         {row.nome}
                       </span>
                    ) : (
                      <span className="text-muted">Aguardando...</span>
                    )}
                  </td>

                  <td>
                    {row.gestor ? (
                       <span style={{ fontWeight: '500', color: 'var(--text-secondary)' }}>{row.gestor}</span>
                    ) : (
                       <span className="text-muted">-</span>
                    )}
                  </td>

                  {pricingMode === 'Amazon' && (
                    <td style={{ backgroundColor: '#fff7ed', borderLeft: '1px solid var(--border)', borderRight: '1px solid var(--border)' }}>
                       {row.asin ? (
                         <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                            <span style={{ fontWeight: '600', color: '#ea580c' }}>{row.asin}</span>
                            <a href={`https://www.amazon.com.br/dp/${row.asin}`} target="_blank" rel="noreferrer" style={{ fontSize: '0.8rem', color: '#0ea5e9', display: 'flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}>
                              Ver Produto <ExternalLink size={12} />
                            </a>
                         </div>
                       ) : (
                          <span className="text-muted" style={{ fontSize: '0.75rem' }}>Sem ASIN</span>
                       )}
                    </td>
                  )}

                  <td style={{ fontWeight: '500' }}>
                    {formatCurrency(row.cmv)}
                  </td>

                  <td style={{ backgroundColor: '#f8fafc', position: 'relative' }}>
                    <input 
                      type="number" 
                      className="form-control action-input"
                      style={{ width: '90px' }}
                      value={row.precoAcao || ''}
                      onChange={(e) => updateRow(row.id, 'precoAcao', Number(e.target.value))}
                    />
                  </td>

                  <td>
                    <input 
                      type="number" 
                      className="form-control" 
                      style={{ width: '80px' }}
                      value={row.rebate || ''}
                      onChange={(e) => updateRow(row.id, 'rebate', Number(e.target.value))}
                    />
                  </td>

                  <td>
                    <input 
                      type="number" 
                      className="form-control" 
                      style={{ width: '70px' }}
                      value={row.comissao || ''}
                      onChange={(e) => updateRow(row.id, 'comissao', Number(e.target.value))}
                    />
                  </td>

                  <td className="text-danger">
                    {formatCurrency(impostosRs)}
                    <div style={{ fontSize: '0.65rem', marginTop: '2px', color: 'var(--text-secondary)' }}>
                      ({formatPercent(row.pisCofins + row.icms)})
                    </div>
                  </td>

                  <td style={{ fontWeight: '600', color: '#0369a1' }}>
                    {formatCurrency(receitaLiquida)}
                  </td>

                  <td>
                    <span className={`badge ${mblPerc >= 0 ? 'badge-success' : 'badge-danger'}`}>
                      {formatPercent(mblPerc)}
                    </span>
                  </td>

                  <td>
                    <button 
                      onClick={() => removeRow(row.id)}
                      style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                      title="Remover"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default App;
