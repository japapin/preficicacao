-- 1. Cria a tabela de base de produtos
CREATE TABLE public.produtos_base (
    id SERIAL PRIMARY KEY,
    sku TEXT UNIQUE NOT NULL,
    nome TEXT NOT NULL,
    fornecedor TEXT,
    categoria TEXT,
    cmv_atual NUMERIC(10,4) NOT NULL DEFAULT 0,
    pis_cofins_perc NUMERIC(5,2) DEFAULT 9.25,
    icms_perc NUMERIC(5,2) DEFAULT 9.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 2. Cria a tabela para salvar as simulações
CREATE TABLE public.simulacoes_precificacao (
    id SERIAL PRIMARY KEY,
    sku TEXT NOT NULL,
    nome_produto TEXT,
    preco_acao NUMERIC(10,2),
    preco_calculado NUMERIC(10,2),
    rebate_adicional NUMERIC(10,2),
    comissao_perc NUMERIC(5,2),
    cmv_atual NUMERIC(10,2),
    margem_bruta_rs NUMERIC(10,2),
    mbl_perc NUMERIC(5,2),
    data_simulacao TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 3. Inserindo alguns dados mockados baseados na planilha para você testar imediatamente!
INSERT INTO public.produtos_base (sku, nome, fornecedor, categoria, cmv_atual, pis_cofins_perc, icms_perc)
VALUES 
    ('2311355', 'Multifuncional Brother DCPL1632W - Laser', 'BROTHER', 'Informática', 1058.93, 9.25, 17.00),
    ('2224684', 'Freezer Horizontal Consul 307 Litros 220V', 'WHIRLPOOL', 'Eletrodomésticos', 1492.35, 9.25, 9.00),
    ('2224624', 'Smart TV LCD LED 50 Philco', 'BRITANIA', 'TV e Acessórios', 1381.08, 9.25, 9.00),
    ('2224601', 'Smart TV 50 DLED Philips', 'ENVISION', 'TV e Acessórios', 1469.04, 9.25, 9.00)
ON CONFLICT (sku) DO NOTHING;
