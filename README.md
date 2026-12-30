# GNotify Island

O GNotify Island mostra os avisos em uma linha abaixo do relógio. **Passe o ponteiro sobre a ilha** para ver a mensagem e as ações do aplicativo. Ao retirar o ponteiro, o aviso volta a uma linha.

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: light)" srcset="docs/aviso-claro.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/aviso.webp">
  <source media="(prefers-color-scheme: light)" srcset="docs/ilha-claro.webp">
  <img src="docs/ilha.webp" alt="O lembrete de reunião se expande quando o ponteiro entra na ilha e volta a uma linha quando ele sai.">
</picture>

<details>
<summary>Ver as duas imagens sem animação</summary>

**Com o ponteiro fora da ilha**, aparecem apenas o ícone do aplicativo, o título e o botão de fechar.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/aviso-claro.webp">
  <img src="docs/aviso.webp" alt="Ícone do Calendário, título Reunião em 10 minutos e botão de fechar">
</picture>

**Com o ponteiro sobre a ilha**, aparecem os detalhes e as ações disponíveis.

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/acoes-claro.webp">
  <img src="docs/acoes.webp" alt="Lembrete de reunião expandido com os botões Adiar e Abrir">
</picture>

</details>

*Prévias ilustrativas. Os botões disponíveis dependem do aplicativo.*

O GNOME continua controlando a exibição e a duração dos avisos. Os alertas que o GNOME já abre por inteiro, como os críticos, continuam aparecendo expandidos. Seus atalhos, sons, histórico e preferências de **Não perturbe** continuam valendo.

Para rever os avisos, clique no relógio ou pressione **Super + V**.

## Instalar ou atualizar

Você precisa do **GNOME 50 ou 51**. Para atualizar, use a nova pasta extraída do ZIP e siga os mesmos passos.

1. [Baixe o GNotify Island em ZIP](https://github.com/rafatosta/gnotify-island/archive/refs/heads/main.zip) e extraia o arquivo.
2. Abra a pasta **gnotify-island-main**, clique com o botão direito em um espaço vazio e escolha **Abrir no terminal**.
3. Cole o comando abaixo e pressione **Enter**.

```sh
bash gnotify.sh instalar
```

**Encerre a sessão e entre novamente.** Abra o aplicativo **Extensões** e ative **GNotify Island**.

Se você não tiver o aplicativo **Extensões**, abra um terminal após entrar novamente e execute este comando.

```sh
gnome-extensions enable gnotify-island@rtosta.com
```

## Experimentar

Com o modo **Não perturbe** desligado, envie um lembrete de teste pelo terminal. Passe o ponteiro sobre o aviso e depois retire-o para ver a ilha encolher.

```sh
notify-send -a Calendário -i x-office-calendar "Reunião em 10 minutos" "Planejamento da semana · 14h"
```

## Desinstalar

Para voltar temporariamente aos avisos originais, desative **GNotify Island** no aplicativo **Extensões**.

Para remover a extensão, abra o terminal na pasta que você extraiu e execute o comando abaixo.

```sh
bash gnotify.sh remover
```

Se já apagou a pasta, você também pode remover a extensão pelo aplicativo **Extensões**.
