/**
 * Explica em português porque falhou a subscrição às notificações. O nome técnico do erro fica entre parênteses:
 * ajuda a perceber a causa quando a pessoa o transmite.
 */
export function explicarErroDePush(erro: unknown): string {
  const nome = erro instanceof Error || erro instanceof DOMException ? erro.name : typeof erro
  const tecnico = ` (${nome})`
  switch (nome) {
    case 'NotAllowedError':
      return `O Chrome não deixou ativar as notificações. Confirma nas definições do Android (Apps > No Excuses ou Chrome > Notificações) que estão permitidas.${tecnico}`
    case 'AbortError':
      return `O serviço de notificações do Google não respondeu. Experimenta com Wi-Fi ou dados (sem VPN nem bloqueador de anúncios), confirma que os Serviços Google Play estão atualizados e tenta outra vez.${tecnico}`
    case 'InvalidStateError':
      return `O Chrome está a recuperar de uma ativação anterior. Fecha a app, abre-a outra vez e tenta de novo.${tecnico}`
    case 'NotSupportedError':
    case 'SecurityError':
      return `Este browser não deixa ativar as notificações neste site.${tecnico}`
    default:
      return `Não foi possível ativar as notificações. Tenta outra vez dentro de instantes.${tecnico}`
  }
}