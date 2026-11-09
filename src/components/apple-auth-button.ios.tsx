import { requireOptionalNativeModule } from 'expo';
import { AppleAuthButtonBase, type AppleAuthButtonProps } from './apple-auth-button-base';

// El acceso con Apple en iOS usa el flujo nativo, que necesita este módulo. En un
// build sin él, el botón no sirve, así que no se pinta.
const isAppleAuthNativeAvailable = requireOptionalNativeModule('ExpoAppleAuthentication') != null;

/**
 * En iOS se usa el mismo botón que el de Google en lugar del nativo de Apple:
 * el nativo siempre dice «Sign in with Apple», es negro y no admite bordes de píldora.
 */
export function AppleAuthButton(props: AppleAuthButtonProps) {
  if (!isAppleAuthNativeAvailable) return null;
  return <AppleAuthButtonBase {...props} />;
}
