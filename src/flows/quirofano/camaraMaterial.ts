export function mensajeErrorCamara(error: unknown, contextoSeguro: boolean): string {
  if (!contextoSeguro) {
    return "El navegador bloquea la cámara porque no reconoce esta conexión como segura. Abre el sistema con HTTPS y comprueba que el certificado sea de confianza en esta PC.";
  }
  const nombre = error && typeof error === "object" && "name" in error ? error.name : "";
  switch (nombre) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return "El acceso a la cámara está bloqueado. En los permisos de este sitio permite Cámara y revisa también Configuración de Windows > Privacidad y seguridad > Cámara. Si el navegador muestra una advertencia de certificado, corrige primero la conexión HTTPS.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No se encontró una cámara en esta PC. Conecta una cámara o utiliza Cargar imagen.";
    case "NotReadableError":
    case "TrackStartError":
      return "No se pudo utilizar la cámara. Cierra Cámara de Windows, Teams, Zoom u otras aplicaciones que puedan estar usándola y vuelve a intentar.";
    case "OverconstrainedError":
      return "La cámara no admite la configuración solicitada. Selecciona otra cámara o carga una imagen.";
    case "AbortError":
      return "Se interrumpió el inicio de la cámara. Vuelve a intentar.";
    default:
      return "No se pudo iniciar la vista previa. Revisa los permisos de cámara y vuelve a intentar. También puedes cargar una imagen.";
  }
}

export async function solicitarCamaraMaterial(dispositivos: Pick<MediaDevices, "getUserMedia">): Promise<MediaStream> {
  try {
    return await dispositivos.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
  } catch (error) {
    if (!error || typeof error !== "object" || !("name" in error) || error.name !== "OverconstrainedError") throw error;
    return dispositivos.getUserMedia({ audio: false, video: true });
  }
}
