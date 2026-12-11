import { Component, type ErrorInfo, type ReactNode } from "react";
import "./ErrorAplicacion.css";
export class ErrorAplicacion extends Component<{ children: ReactNode; local?: boolean }, { fallo: boolean; falloDeCarga: boolean }> {
  state = { fallo: false, falloDeCarga: false };
  static getDerivedStateFromError(error: Error) {
    return {
      fallo: true,
      falloDeCarga: /Failed to fetch dynamically imported module|Importing a module script failed|Failed to load module script|Loading (?:CSS )?chunk|Unable to preload CSS/i.test(error.message),
    };
  }
  reintentar = () => {
    if (this.state.falloDeCarga) {
      window.location.reload();
      return;
    }
    this.setState({ fallo: false, falloDeCarga: false });
  };
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("Error en la vista clínica", error, info.componentStack); }
  render() {
    if (!this.state.fallo) return this.props.children;
    return <div className={`error-clinico ${this.props.local ? "error-clinico-local" : ""}`}>
      <section className="error-clinico-tarjeta" role="alert">
        <img className="error-clinico-logo" src="/logo-hospital-original.png?v=clinico-azul-24698f" alt="Hospital María Esperanza" />
        <p className="error-clinico-etiqueta">SISTEMA CLÍNICO</p>
        <span className="error-clinico-estado">No se pudo mostrar esta sección</span>
        <h1>Ocurrió un inconveniente al cargar</h1>
        <p>Intenta abrir esta vista nuevamente para continuar con tu trabajo.{this.props.local ? " También puedes acceder a otra sección desde el menú." : " Si el inconveniente persiste, recarga la página."}</p>
        <div className="error-clinico-acciones">
          <button type="button" className="error-clinico-primario" onClick={this.reintentar}>Intentar de nuevo</button>
          <button type="button" onClick={() => window.location.reload()}>Recargar página</button>
        </div>
        <small>Al recargar, podrías perder los cambios que aún no hayas guardado. Si el inconveniente continúa, comunícate con el área de Sistemas.</small>
      </section>
    </div>;
  }
}
