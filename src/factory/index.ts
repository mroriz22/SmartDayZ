/**
 * Public surface da fábrica — importe daqui no código do produto / Lovable.
 *
 *   import { requireAccess, analytics, factoryConfig } from "@/factory"
 */
export { factoryConfig, isPaywalledPath, planFeatures } from "./config";
export {
  getAccess,
  getEntitlement,
  resolveAccess,
  hasFeature,
  startTrial,
  activatePaid,
  type AccessSnapshot,
  type AccessStatus,
} from "./billing";
export { analytics, track } from "./analytics";
export { getSessionAccess, requireAccess } from "./access";
export { RequireAccess } from "./RequireAccess";
export { useAccess, trackClient } from "./useAccess";
export {
  SuporteWhatsApp,
  montaMensagem,
  linkSuporte,
  SUPORTE_WHATSAPP,
  SUPORTE_NOME,
} from "./SuporteWhatsApp";
