import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from './AuthContext';

const MUNICIPIO_PATH = 'municipios/pueblo-nuevo';
const MAX_NOTIFICACIONES = 20;

const NuevasMesasContext = createContext({
    notificaciones: [],
    puestos: {},
    candidatos: [],
    descartar: () => { },
    descartarTodas: () => { }
});

export function useNuevasMesas() {
    return useContext(NuevasMesasContext);
}

/**
 * Escucha la colección `conteos` y genera una notificación cada vez que
 * llega una mesa nueva. Vive por encima de las rutas (en App.jsx) para que
 * el listener y la cola de avisos no se reinicien al navegar entre páginas.
 * Solo se activa para administradores.
 */
export function NuevasMesasProvider({ children }) {
    const { currentUser, isAdmin } = useAuth();
    const [notificaciones, setNotificaciones] = useState([]);
    const [puestos, setPuestos] = useState({});
    const [candidatos, setCandidatos] = useState([]);

    useEffect(() => {
        if (!currentUser || !isAdmin) {
            setNotificaciones([]);
            return;
        }

        let cancelado = false;
        // Mesas que ya existían (o ya avisamos) -> firma de su último reporte
        const vistos = new Map();
        const firma = (d) => `${d.timestamp}|${d.sumaTotal}|${d.reportadoPor}`;
        // La primera carga trae todas las mesas ya informadas: no son "nuevas"
        let lineaBaseLista = false;

        // Nombres de puestos (para mostrar a qué puesto pertenece la mesa)
        getDocs(collection(db, `${MUNICIPIO_PATH}/puestos`))
            .then((snap) => {
                if (cancelado) return;
                const mapa = {};
                snap.docs.forEach((d) => { mapa[d.id] = { id: d.id, ...d.data() }; });
                setPuestos(mapa);
            })
            .catch((err) => console.error('[NuevasMesas] Error cargando puestos:', err));

        // Candidatos (para mostrar nombre y color de cada votación)
        const unsubCandidatos = onSnapshot(
            doc(db, MUNICIPIO_PATH),
            (snap) => setCandidatos(snap.exists() ? (snap.data().candidatos || []) : []),
            (err) => console.error('[NuevasMesas] Error escuchando candidatos:', err)
        );

        const unsubConteos = onSnapshot(
            collection(db, 'conteos'),
            (snap) => {
                if (!lineaBaseLista) {
                    snap.docs.forEach((d) => vistos.set(d.id, firma(d.data())));
                    // Si llegó primero desde caché, esperamos el snapshot del servidor
                    if (!snap.metadata.fromCache) {
                        lineaBaseLista = true;
                        console.log(`[NuevasMesas] Escuchando conteos. Mesas ya informadas: ${snap.size}`);
                    }
                    return;
                }

                const nuevas = [];
                snap.docChanges().forEach((change) => {
                    const id = change.doc.id;
                    if (change.type === 'removed') {
                        // Si borran la mesa y la vuelven a informar, debe avisar de nuevo
                        vistos.delete(id);
                        return;
                    }

                    const data = change.doc.data();
                    const esNueva = !vistos.has(id);
                    // Misma mesa reinformada (setDoc sobre el mismo documento): llega como 'modified'
                    const reinformada = !esNueva && change.type === 'modified' && vistos.get(id) !== firma(data);
                    vistos.set(id, firma(data));
                    if (!esNueva && !reinformada) return;

                    // Escritura hecha desde este mismo navegador (ej. el admin cargando votos)
                    if (change.doc.metadata.hasPendingWrites) return;

                    // Se descartan las fotos en base64 (legacy): pueden pesar mucho y no se usan en el aviso
                    // eslint-disable-next-line no-unused-vars
                    const { fotosE14, fotoE14, ...conteo } = data;
                    console.log(`[NuevasMesas] ${esNueva ? 'Mesa nueva' : 'Mesa actualizada'}: ${id}`);
                    nuevas.push({
                        id,
                        tipo: esNueva ? 'nueva' : 'actualizada',
                        recibidaEn: Date.now(),
                        conteo: { ...conteo, mesaId: conteo.mesaId || id }
                    });
                });

                if (nuevas.length > 0) {
                    // La más reciente primero
                    const ids = new Set(nuevas.map((n) => n.id));
                    setNotificaciones((prev) =>
                        [...nuevas.reverse(), ...prev.filter((n) => !ids.has(n.id))].slice(0, MAX_NOTIFICACIONES)
                    );
                }
            },
            (err) => console.error('[NuevasMesas] Error escuchando conteos:', err)
        );

        return () => {
            cancelado = true;
            unsubCandidatos();
            unsubConteos();
        };
    }, [currentUser, isAdmin]);

    const descartar = useCallback((id) => {
        setNotificaciones((prev) => prev.filter((n) => n.id !== id));
    }, []);

    const descartarTodas = useCallback(() => setNotificaciones([]), []);

    const value = useMemo(
        () => ({ notificaciones, puestos, candidatos, descartar, descartarTodas }),
        [notificaciones, puestos, candidatos, descartar, descartarTodas]
    );

    return (
        <NuevasMesasContext.Provider value={value}>
            {children}
        </NuevasMesasContext.Provider>
    );
}
