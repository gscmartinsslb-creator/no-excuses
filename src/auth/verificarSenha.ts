import { senhaFoiExposta } from './senhaExposta'

/** O ponto de entrada usado pelos ecrãs (os testes substituem-no, para não irem à internet). */
export const verificarSenha: (senha: string) => Promise<boolean> = (senha) => senhaFoiExposta(senha)
