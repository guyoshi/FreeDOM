# Arte da ilha — atualização de 28/12/2026

Aprovado por Gui: Lino (raposa, antes Lina), Noah (coelho), Mira (coruja), poses e retratos de diálogo, e 16 objetos decorativos novos. O ID interno `lina` continua estável, para não quebrar gatilhos, modelos, saves ou receitas. Os 3 modelos usam a mesma grade 4×4 de 48×64, oito clips e âncora nos pés. Altura visível de cerca de 43–49 px; árvores de 91–115 px; vaso de 25 px, regador e conchas de 24 px. Objetos em pé têm footprint e colisão de base, enfeites de chão são atravessáveis.

O pacote Ilha recebeu duas páginas novas, `terreno-v2` (47 variantes para grama, caminho e grama alta, preservando IDs, prioridades e junções) e `decoracao-v2` (16 elementos cadastrados na paleta). O mapa existente não ganha objetos automaticamente. As imagens antigas continuam na história Git; as fontes geradas e aprovadas estão na conversa/Library.

- Uso novo: abrir o projeto demonstrativo atualizado.
- Projeto do autor já salvo no Windows: depois do Pull, **fechar o Studio**, abrir `atualizar-arte-ilha.bat`, selecionar o arquivo .freedom.json (ou arrastá-lo ao BAT), confirmar a atualização, reabrir o arquivo no Studio. O script valida antes, preserva a posição de todos os objetos, mapas, regras, velocidade, atributos e receitas (troca apenas menções visíveis de Lina), e faz backup ao lado do arquivo. Não copia o mapa de exemplo sobre um projeto existente. Não edita a biblioteca privada nem o autosave do navegador diretamente.
- A nova arte fica no pacote Ilha existente, não altera os demais pacotes. A ferramenta não instala decor automaticamente em projetos sem os três personagens; conflitos de IDs são tratados sem sobrescrever props personalizados.

QA: 16 quadros por modelo, 12 ciclos analisados com a ferramenta local, sem alerta heurístico de movimento; o terceiro passo frontal da Mira foi espelhado a partir da pose frontal simétrica para alternar os pés. A heurística não certifica anatomia; ainda revisar caminhadas de perfil no jogo. Retratos de diálogo de 192×192 com transparência. Sem normal maps novos. A biblioteca reutiliza o formato atual, sem nova dependência.
