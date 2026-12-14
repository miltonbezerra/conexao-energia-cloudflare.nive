# Como atualizar o site Conexão Energia

## Rotina da pasta local, sem zip

A pasta no HD é uma cópia do repositório do GitHub. Nada de baixar e descompactar pacote a cada mudança.

Pré-requisito: Git instalado no computador.

Primeira vez, clonar o repositório na pasta dos projetos:

```
git clone https://github.com/miltonbezerra/conexao-energia-cloudflare.nive.git
```

O repositório é privado: na primeira vez ele pede o login do GitHub e guarda.

Depois, sempre que quiser a versão mais nova na sua pasta:

```
cd conexao-energia-cloudflare.nive
git pull
```

Ele baixa só o que mudou desde a última atualização.

## Como uma alteração chega ao ar

1. Milton pede a alteração para a Nive no chat e aprova antes de qualquer mudança.
2. A Nive edita e envia ao repositório no GitHub.
3. O Cloudflare Pages, ligado ao repositório, publica sozinho em https://conexaoenergia.pages.dev/
4. Milton roda `git pull` quando quiser e a pasta local fica igual.

## Publicação manual na Cloudflare, se um dia precisar

1. Acesse o painel da Cloudflare, Workers & Pages, projeto `conexaoenergia`.
2. Crie um novo deploy por upload direto.
3. Envie a pasta `public` ou um ZIP contendo `index.html` na raiz.
4. Confirme e aguarde o endereço https://conexaoenergia.pages.dev/ atualizar.

## Regras combinadas

- Nenhuma modificação sem a permissão do Milton: mostrar antes, executar só com o sim dele.
- Toda alteração aprovada é replicada nos três lugares: Cloudflare, GitHub e pasta local, sempre na mesma versão.
- Consulta Tarifária está aberta para apresentação, sem login, por decisão do Milton em 2026-12-12; pode ser fechada de novo quando ele pedir.
- O menu Blog Técnico abre direto a publicação mais recente do blog.
- Nenhuma senha ou chave entra nos arquivos do projeto.
