# Documentação: Simulador de Margem Líquida (MBL) 📈

Este documento serve como guia definitivo sobre o funcionamento, as fórmulas matemáticas aplicadas, o modo de operação e a stack tecnológica utilizada no **Simulador de Margem Líquida**.

---

## 1. Fórmulas e Lógica de Cálculo Matemático 🧮

O núcleo deste sistema é a engenharia de custos para determinação da rentabilidade final de um produto vendido online. O sistema baseia-se em percentuais tributários, custos fixos e taxas de comissionamento de marketplaces (como a Amazon).

### 1.1 Fórmulas de Custos e Impostos
Para cada produto analisado, as seguintes variáveis são aplicadas:
- **Impostos Percentuais Totais (`Impostos %`)**: Soma das alíquotas do produto.
  `Impostos % = (PIS/COFINS + ICMS) / 100`
- **Novo CMV (Custo da Mercadoria Vendida ajustado)**: Custo base deduzindo possíveis abatimentos.
  `Novo CMV = CMV Base - Rebate`
- **Impostos em Reais (`Impostos R$`)**: Valor monetário descontado na fonte com base no preço de venda.
  `Impostos R$ = Preço AÇÃO * Impostos %`

### 1.2 Cálculo de Receita e Margem
- **Receita Líquida (`RL`)**: O valor final que a empresa retém após pagar as obrigações fiscais.
  `Receita Líquida = Preço AÇÃO - Impostos R$`
- **Margem Bruta (R$)**: O lucro bruto em espécie descontando o custo ajustado.
  `Margem Bruta R$ = Receita Líquida - Novo CMV`
- **Margem Bruta Percentual (`MB %`)**: Representatividade do lucro sobre a Receita Líquida.
  `Margem Bruta % = (Margem Bruta R$ / Receita Líquida) * 100`

### 1.3 MBL (Margem Bruta Líquida) - O Resultado Final
O MBL reflete o lucro percentual final deduzindo a taxa da plataforma onde o produto está sendo vendido (comissão).
- **Fórmula de MBL (%)**:
  `MBL % = Margem Bruta % - Comissão %`

---

## 2. Precificação Reversa (MBL Alvo) 📉 ➔ 💵

Esta é a funcionalidade mais poderosa do simulador. O sistema permite aplicar **Engenharia Reversa**: em vez de informar um preço e ver se a margem é boa, o usuário informa a **margem desejada** e o sistema entrega **qual deve ser o preço de venda**.

**Como a fórmula é derivada algebraicamente?**
1. Sabemos que `MBL% = Margem Bruta% - Comissao%`
2. Substituindo: `MBL% + Comissao% = (Receita Líquida - CMV) / Receita Líquida`
3. A equação avança para isolar o Preço de Venda (`Preço AÇÃO`).

**A Fórmula Master Aplicada no Código:**
`Preço AÇÃO = CMV / [ (1 - Impostos%) * (1 - (MBL Alvo% + Comissão%) / 100) ]`

*Nota: Durante o fetch (busca no Supabase), assim que os custos e os tributos são injetados na memória, a aplicação executa este cálculo de divisor (`denom`) de forma síncrona. Se for matematicamente impossível (denominador < 0), ele ignora a precificação reversa para evitar quebra de sistema.*

---

## 3. Como Operar o Sistema ⚙️

O sistema foi desenhado para maximizar a velocidade de simulações com grandes massas de dados.

### A. Alternância de Canal (Toggle Amazon / Geral)
No canto direito superior, há o seletor de "Canal de Precificação":
- **Amazon**: A tabela puxa e exibe a coluna `ASIN / Link Amazon`. Utilizado para análises onde a validação visual do produto na página da Amazon é importante.
- **Geral**: Oculta o ASIN, enxugando a tabela para simulações multiplataforma/outros canais.

### B. Colagem Inteligente de Lote (Cópia e Cola do Excel)
O sistema possui uma análise avançada por RegEx e separadores nativos do Excel/Planilhas (Tabulação `\t`).
Você pode selecionar múltiplas linhas e colunas no seu Excel e colar direto na caixa de texto. O sistema aceita a colagem em até **4 Colunas Simultâneas**:
1. **SKU (Código)** - Obrigatório
2. **Preço Ação** - Opcional
3. **Comissão %** - Opcional (Padrão 6%)
4. **MBL Alvo %** - Opcional

**Tratamento de Dados**: Se você colar preços no formato brasileiro (`R$ 2.599,90`) ou comissão (`12,5%`), o algoritmo limpa símbolos de cifrão e porcentagem, remove pontos de milhares e converte a vírgula para ponto decimal de máquina (`2599.90`), garantindo perfeição matemática instantaneamente.

Se a 4ª coluna (MBL Alvo) for informada na cópia, o valor da coluna "Preço" será automaticamente sobrescrito pelo Preço Matemático Perfeito calculado pela Precificação Reversa.

### C. Exportação Dinâmica (Excel)
O botão "Exportar Excel" gera uma planilha XLSX formatada "sob medida".
As células monetárias já saem com máscaras de contabilidade, e colunas de MBL/Comissão saem como porcentagens textuais legíveis. A largura (width) das colunas já se autoajusta para o tamanho do nome do produto mais longo da tabela.

---

## 4. Tecnologias e Linguagens Utilizadas 💻

O projeto se consolida em uma arquitetura Frontend moderna e serverless:

- **Linguagem**: `JavaScript (ES6+)` - Utilização de features modernas como desestruturação, Promises (`async`/`await`), e regex complexo.
- **Library Frontend**: `React 18` (via `Vite`) - Construção declarativa da interface, controle profundo de estado global por componente através de `useState`, `useEffect` e `useCallback`. A mutação imutável de estado é fundamental para atualizar uma simulação em andamento de milhares de SKUs sem perda de performance de renderização.
- **Estilização**: `Vanilla CSS3` com arquitetura baseada em **Variáveis Locais (`:root`)**. O design é focado em alta legibilidade corporativa (cores escuras e limpas, painéis bem demarcados, fontes do Google).
- **Banco de Dados (Backend as a Service)**: `Supabase` (Cliente PostgreSQL nativo). É responsável por prover o SDK javascript `supabase-js`, onde a aplicação realiza chamadas de alta performance para recuperar simultaneamente dados das tabelas `pricing` (CMV, Impostos, Gestor) e `asins`.
- **Exportação XLSX**: Biblioteca open-source `xlsx` (SheetJS) responsável pela conversão estruturada de JSON para Workbook e injeção do download de arquivo virtual sem uso do servidor de backend.
- **Icons**: `lucide-react` para iconografia escalável.
