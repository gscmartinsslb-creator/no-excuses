// A data e hora da publicação (posta pelo Vite em `define`, ver vite.config.ts). Vai junto com as sugestões.
declare const __DATA_DA_VERSAO__: string | undefined

export const VERSAO_DA_APP: string = typeof __DATA_DA_VERSAO__ === 'string' ? __DATA_DA_VERSAO__ : 'desenvolvimento'
