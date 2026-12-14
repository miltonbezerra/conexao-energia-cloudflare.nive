# Conexão Energia — Site

Site institucional da Conexão Energia, consultoria independente em engenharia elétrica e eficiência energética do Eng. Milton Bezerra.

- **Site publicado:** https://conexaoenergia.pages.dev/
- **Repositório:** https://github.com/miltonbezerra/conexao-energia-cloudflare.nive
- **Hospedagem:** Cloudflare Pages, projeto `conexaoenergia`, plano gratuito, ligado a este repositório: alteração aprovada e enviada ao GitHub publica sozinha.

## Estrutura

```
conexao-energia-cloudflare.nive/
├── README.md              este arquivo
├── COMO-ATUALIZAR.md      fluxo de atualização do site e da pasta local
├── CALENDARIO-EDITORIAL.md  pauta do blog, 3 posts por semana
├── functions/             APIs do Cloudflare Pages (Consulta Tarifária ANEEL)
└── public/
    ├── index.html         página principal, com os 6 serviços e a calculadora Solar + BESS
    ├── blog/              Blog Técnico, post recente em destaque e menu lateral
    └── consulta-tarifaria/  Consulta Tarifária ANEEL
```

## Consulta Tarifária

Aberta para apresentação, sem login, por decisão do Milton em 2026-12-12: https://conexaoenergia.pages.dev/consulta-tarifaria/

Consulta as tarifas direto na base da ANEEL, por distribuidora, grupo e modalidade. A autenticação antiga continua guardada no código e pode ser religada quando o Milton quiser fechar a área de novo.

## Como guardar no seu HD

A pasta local é uma cópia deste repositório, sem pacote zip. Uma vez só, clone:

```
git clone https://github.com/miltonbezerra/conexao-energia-cloudflare.nive.git
```

Depois, sempre que quiser a versão mais nova, dentro da pasta:

```
git pull
```

## Fluxo de alterações

1. Você pede a alteração para a Nive aqui no chat e aprova antes de qualquer mudança.
2. A Nive edita e envia ao repositório no GitHub.
3. O Cloudflare publica sozinho a partir do GitHub e o endereço público atualiza.
4. Você roda `git pull` na sua pasta quando quiser, e ela fica igual ao repositório.

Assim, site publicado, GitHub e pasta local ficam sempre com a mesma versão.
