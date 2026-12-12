# Conexão Energia — Site

Site institucional da Conexão Energia, consultoria independente em engenharia elétrica e eficiência energética do Eng. Milton Bezerra.

- **Site publicado:** https://conexaoenergia.pages.dev/
- **Repositório:** https://github.com/miltonbezerra/conexao-energia-cloudflare.nive
- **Hospedagem:** Cloudflare Pages, projeto `conexaoenergia`, plano gratuito

## Estrutura

```
conexao-energia-cloudflare.nive/
├── README.md          este arquivo
├── COMO-ATUALIZAR.md  fluxo de atualização do site
└── public/
    └── index.html     página principal do site (arquivo único, com imagens embutidas)
```

O `index.html` é autossuficiente: HTML, CSS, JavaScript e imagens vão dentro do próprio arquivo. Não precisa de build, servidor local nem dependências para abrir no navegador.

## Como guardar no seu HD

Baixe o arquivo `conexao-energia-cloudflare.nive.zip`, descompacte numa pasta do seu HD, por exemplo `C:\Projetos TI\Agentes_IA\Projetos_Ativos\conexao-energia-cloudflare.nive`, e pronto: essa pasta é a cópia local do projeto. Para ver o site, abra `public/index.html` no navegador.

## Fluxo de alterações

1. Você pede a alteração para a Nive aqui no chat.
2. A Nive edita o site, republica na Cloudflare Pages e o endereço público atualiza.
3. A mesma alteração é enviada ao repositório no GitHub, em `public/index.html`.
4. Você baixa a versão nova ou atualiza sua pasta local com `git pull`, se tiver clonado o repositório.

Assim, site publicado, GitHub e pasta local ficam sempre com a mesma versão.

## Observação

A área Consulta Tarifária, que depende de banco de dados e autenticação de usuário, ficou fora desta versão por decisão do Milton em 2026-12-12. Ela continua existindo no repositório em `public/consulta-tarifaria`, sem link na página principal, até ser retomada.
