# GNotify Island

O GNotify Island dá às notificações do GNOME o formato de uma ilha que se une à barra superior por duas curvas suaves. Você continua vendo o aplicativo, o título, a mensagem e o botão de fechar.

![Ilustração de um lembrete de reunião abaixo do relógio do GNOME](docs/aviso.webp)

Passe o ponteiro sobre o aviso para ver mais detalhes e as ações que o aplicativo oferece.

![Ilustração do mesmo lembrete com as ações Adiar e Abrir](docs/acoes.webp)

*Imagens ilustrativas. A aparência e as ações disponíveis variam conforme o tema e o aplicativo.*

**Só o visual muda.** O GNOME continua decidindo quando o aviso aparece, por quanto tempo fica na tela e como ele se expande. Seus atalhos, sons, histórico e preferências de **Não perturbe** continuam valendo.

Para rever os avisos, clique no relógio ou pressione **Super + V**.

## Instalar ou atualizar

Você precisa do **GNOME 50 ou 51**. Se já instalou a extensão, siga os mesmos passos para atualizar.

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

Com o modo **Não perturbe** desligado, envie um lembrete de teste pelo terminal. Passe o ponteiro sobre o aviso para ver os detalhes.

```sh
notify-send -i x-office-calendar "Reunião em 10 minutos" "Planejamento da semana · 14h"
```

## Desinstalar

Para voltar temporariamente aos avisos originais, desative **GNotify Island** no aplicativo **Extensões**.

Para remover a extensão, abra o terminal na pasta que você extraiu e execute o comando abaixo.

```sh
bash gnotify.sh remover
```

Se já apagou a pasta, você também pode remover a extensão pelo aplicativo **Extensões**.
