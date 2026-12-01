import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BellRing, X, User, Clock, ArrowRight } from 'lucide-react';
import { useNuevasMesas } from '../../context/NuevasMesasContext';

function formatearHora(ts) {
    if (!ts) return '';
    try {
        const fecha = ts.seconds ? new Date(ts.seconds * 1000) : new Date(ts);
        if (isNaN(fecha.getTime())) return '';
        return fecha.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
        return '';
    }
}

/**
 * Banner para administradores: avisa cuando se informa una mesa nueva y
 * muestra su información. Muestra la más reciente y deja las demás en cola.
 */
export function NuevaMesaBanner() {
    const { notificaciones, puestos, candidatos, descartar, descartarTodas } = useNuevasMesas();
    const location = useLocation();

    if (notificaciones.length === 0) return null;

    const actual = notificaciones[0];
    const { conteo } = actual;
    const pendientes = notificaciones.length - 1;
    const puestoNombre = puestos[conteo.puestoId]?.nombre || 'Puesto desconocido';
    const hora = formatearHora(conteo.timestamp) || formatearHora(actual.recibidaEn);
    const fueraDelDashboard = location.pathname !== '/dashboard';

    return (
        <div className="sticky top-16 z-30 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-900/40 shadow-lg p-4"
            >
                {/* Encabezado */}
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                        <div className="shrink-0 mt-0.5 h-9 w-9 rounded-full bg-green-600 text-white flex items-center justify-center">
                            <BellRing className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-green-700 dark:text-green-300">
                                {actual.tipo === 'actualizada' ? 'Mesa reinformada (actualizada)' : 'Nueva mesa informada'}
                                {pendientes > 0 && (
                                    <span className="ml-2 normal-case tracking-normal bg-green-600 text-white px-2 py-0.5 rounded-full text-[10px] font-medium">
                                        +{pendientes} más sin revisar
                                    </span>
                                )}
                            </p>
                            <h3 className="font-bold text-base sm:text-lg text-gray-900 dark:text-white leading-tight truncate">
                                {puestoNombre}
                            </h3>
                            <p className="text-sm text-gray-700 dark:text-gray-300">
                                Mesa #{conteo.numeroMesa ?? '—'}
                                {conteo.numeroGlobal != null && (
                                    <span className="text-gray-500 italic"> · Global: {conteo.numeroGlobal}</span>
                                )}
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={() => descartar(actual.id)}
                        className="shrink-0 p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-green-100 dark:text-gray-300 dark:hover:text-white dark:hover:bg-green-800/50"
                        aria-label="Cerrar aviso"
                        title="Cerrar aviso"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Quién y cuándo */}
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600 dark:text-gray-300">
                    <span className="inline-flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5" />
                        {conteo.reportadoPorNombre || 'Desconocido'}
                    </span>
                    {hora && (
                        <span className="inline-flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5" />
                            {hora}
                        </span>
                    )}
                    {conteo.photoCount > 0 && (
                        <span>{conteo.photoCount} foto{conteo.photoCount > 1 ? 's' : ''} E-14</span>
                    )}
                </div>

                {/* Votos por candidato */}
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {candidatos.map((cand) => (
                        <div
                            key={cand.id}
                            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-white/70 dark:bg-gray-800/60"
                        >
                            <span className="flex items-center gap-2 min-w-0">
                                <span
                                    className="w-3 h-3 rounded-full shrink-0"
                                    style={{ backgroundColor: cand.color }}
                                />
                                <span className="text-sm text-gray-700 dark:text-gray-200 truncate">
                                    {cand.nombre}
                                </span>
                            </span>
                            <span className="font-bold text-gray-900 dark:text-white">
                                {(conteo.porCandidato?.[cand.id] || 0).toLocaleString()}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Otros votos y total */}
                <div className="mt-3 pt-3 border-t border-green-200 dark:border-green-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-gray-600 dark:text-gray-300">
                        <span>Blanco: <b className="text-gray-900 dark:text-white">{(conteo.votosBlanco || 0).toLocaleString()}</b></span>
                        <span>Nulos: <b className="text-gray-900 dark:text-white">{(conteo.votosNulos || 0).toLocaleString()}</b></span>
                        <span>No marcados: <b className="text-gray-900 dark:text-white">{(conteo.votosNoMarcados || 0).toLocaleString()}</b></span>
                        <span>Total E-14: <b className="text-blue-600 dark:text-blue-400">{(conteo.sumaTotal || 0).toLocaleString()}</b></span>
                    </div>

                    <div className="flex items-center gap-3 text-sm">
                        {fueraDelDashboard && (
                            <Link
                                to="/dashboard"
                                className="inline-flex items-center gap-1 font-medium text-green-700 dark:text-green-300 hover:underline"
                            >
                                Ir al dashboard <ArrowRight className="h-4 w-4" />
                            </Link>
                        )}
                        {pendientes > 0 && (
                            <button
                                onClick={descartarTodas}
                                className="font-medium text-gray-600 dark:text-gray-300 hover:underline"
                            >
                                Descartar todas ({notificaciones.length})
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
