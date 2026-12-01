# Busca ampla pode repetir trabalho e produzir um inventário incompleto

## Contexto e reprodução

Uma solicitação combinava uma matriz de compatibilidade com um inventário de ocorrências em arquivos de um projeto. A matriz foi recuperada. Duas buscas finais sem progresso duraram 371.990 ms e 373.905 ms. O job completo levou 3.642 s e acumulou 267.449 tokens locais de entrada entre chamadas. Uma segunda unidade restringiu os caminhos e recuperou ocorrências em 7 s, com zero tokens locais. O recibo dessa unidade continha um marcador de truncamento. Os tempos correspondem a escopos diferentes. A captura consultada não atribui custo pago ou saturação de hardware a essas duas buscas.

Para reproduzir o defeito funcional, use uma árvore temporária com uma ocorrência no primeiro arquivo, outra em um subdiretório e um arquivo acima do limite de leitura. Solicite uma ocorrência e observe se a busca visita o subdiretório. Depois procure uma expressão ausente e confira se o resultado identifica que parte da árvore ficou sem leitura.

## Diagnóstico e correção local

A busca enumerava arquivos antes de aplicar o limite de ocorrências. A correção percorre a árvore sob demanda, encerra a enumeração ao atingir o limite e informa lacunas de leitura. O teste em `constructor/test-search-coverage.mts` confere as visitas ao diretório, o limite de ocorrências, a exclusão de dependências, a ausência real de correspondências e a distinção entre pesquisa completa e parcial.

A auditoria preservou a matriz da primeira tentativa e aceitou apenas os fatos visíveis da segunda. A fixture mede o comportamento da busca no repositório. O ganho de tempo em produção e a qualidade integral do inventário histórico continuam sem comprovação.
