# Como atualizar o site Conexão Energia

## Caminho simples, sem instalar nada

1. Peça a alteração para a Nive no chat do Muse.
2. Ela edita, republica em https://conexaoenergia.pages.dev/ e envia a alteração ao GitHub.
3. Para atualizar a pasta do seu HD, baixe o novo pacote ou o arquivo `public/index.html` do repositório e substitua o antigo.

## Caminho com Git, para quem quer sincronizar sozinho

Pré-requisito: Git instalado no computador.

Primeira vez, clonar o repositório:

```
git clone https://github.com/miltonbezerra/conexao-energia-cloudflare.nive.git
```

Depois, sempre que quiser a versão mais nova na sua pasta:

```
cd conexao-energia-cloudflare.nive
git pull
```

## Publicação manual na Cloudflare, se um dia precisar

1. Acesse o painel da Cloudflare, Workers & Pages, projeto `conexaoenergia`.
2. Crie um novo deploy por upload direto.
3. Envie a pasta `public` ou um ZIP contendo `index.html` na raiz.
4. Confirme e aguarde o endereço https://conexaoenergia.pages.dev/ atualizar.

## Regras combinadas

- Toda alteração aprovada pelo Milton é replicada nos três lugares: Cloudflare, GitHub e pacote local.
- Consulta Tarifária fica fora da página principal até o Milton pedir para retomar, pois depende de banco de dados e login.
- Nenhuma senha ou chave entra nos arquivos do projeto.
