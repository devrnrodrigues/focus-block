# FocusBlock

Extensão para Google Chrome (Manifest V3) voltada para produtividade, com bloqueio de sites personalizados e vídeos curtos diretamente no navegador.

## Funcionalidades

- **Sites personalizados**: adicione, ative, desative ou remova domínios da lista de bloqueio, com suporte a subdomínios e validação de endereço.
- **Vídeos curtos**: bloqueio individual para YouTube Shorts, Instagram Reels e Facebook Reels.
- **Controles independentes**: chaves gerais separadas para ativar ou pausar o bloqueio de sites e de vídeos curtos.
- **Ocultação e redirecionamento**: oculta atalhos e prateleiras de vídeos curtos na página, redireciona feeds bloqueados para a tela de aviso e converte links diretos de Reels no Instagram e Facebook para visualizações padrão.
- **Página de bloqueio**: exibe o domínio ou recurso bloqueado com uma frase motivacional aleatória.
- **Interface adaptável**: popup minimalista com alternância entre tema claro e escuro e salvamento exclusivamente local no navegador.

## Tecnologias

- Chrome Extension Manifest V3
- JavaScript (ES Modules)
- Vite 6
- Tailwind CSS 4
- Lucide Icons

## Permissões

A extensão solicita apenas as permissões necessárias:

- `storage`: salva preferências, lista de sites e estados de bloqueio em `chrome.storage.local`.
- `declarativeNetRequest`: aplica e atualiza regras dinâmicas de bloqueio de rede.
- `tabs`: verifica, redireciona e recarrega abas afetadas quando uma regra muda.

## Estrutura do projeto

```text
public/
  icons/
  manifest.json
src/
  background/
    service-worker.js
  blocked/
    blocked.html
    blocked.js
  content/
    facebook-reels.js
    instagram-reels.js
    youtube-shorts.js
  popup/
    popup.css
    popup.html
    popup.js
  shared/
    custom-sites.js
    shorts-settings.js
vite.config.js
```

## Como executar

1. Instale as dependências:

```bash
npm install
```

2. Gere o build de produção:

```bash
npm run build
```

Para recompilar automaticamente durante o desenvolvimento:

```bash
npm run dev
```

3. Carregue a extensão no Chrome:

- Acesse `chrome://extensions`.
- Ative o Modo do desenvolvedor.
- Clique em Carregar sem compactação.
- Selecione a pasta `dist`.

## Privacidade

Todas as configurações ficam armazenadas localmente no navegador por meio da API `chrome.storage.local`. Nenhum dado de navegação é enviado para servidores externos.
