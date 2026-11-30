import { useState, useEffect, useRef, useMemo } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTheme } from '@mui/material/styles'
import useMediaQuery from '@mui/material/useMediaQuery'
import Tabs from '@mui/material/Tabs'
import Tab from '@mui/material/Tab'

import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import InputLabel from '@mui/material/InputLabel'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import List from '@mui/material/List'
import Stepper from '@mui/material/Stepper'
import Step from '@mui/material/Step'
import StepLabel from '@mui/material/StepLabel'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Divider from '@mui/material/Divider'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import CircularProgress from '@mui/material/CircularProgress'
import Tooltip from '@mui/material/Tooltip'
import Grid from '@mui/material/Grid'
import InputAdornment from '@mui/material/InputAdornment'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import { apiGet, apiPost, apiDelete } from '../api'
import { useToast } from '../components/Toast'
import { usePartidoStream } from '../lib/sse'
import {
  Check as CheckIcon, AccessTime as AccessTimeIcon,
  SportsSoccer as GolIcon, Square as YellowCardIcon,
  Block as RedCardIcon, Flag as AutogolIcon, Delete as DeleteIcon,
  SwapHoriz as SwapIcon, PlayArrow as PlayIcon, Pause as PauseIcon,
  Replay as ReplayIcon, SkipNext as SkipNextIcon,
  Undo as UndoIcon, PersonAdd as PersonAddIcon, PictureAsPdf as PdfIcon,
  Verified as VerifiedIcon, HistoryToggleOff as HistoryToggleOffIcon,
  PublishedWithChanges as PublishedWithChangesIcon, VerifiedUser as VerifiedUserIcon,
  Stadium as StadiumIcon, EmojiPeople as EmojiPeopleIcon, Tune as TuneIcon,
  Search as SearchIcon,
  Close as CloseIcon, Groups as GroupsIcon,
  WarningAmber as WarningAmberIcon,

} from '@mui/icons-material'

const RESULTADOS = {
  PENDIENTE: ['Pendiente', 'default'],
  POSTERGADO: ['Postergado', 'warning'],
  LOCAL_GANO: ['Local ganó', 'success'],
  VISITANTE_GANO: ['Visitante ganó', 'success'],
  EMPATE: ['Empate', 'info'],
  W_LOCAL: ['W local', 'secondary'],
  W_VISITANTE: ['W visitante', 'secondary'],
}

const TIPO_ACCION = {
  GOL: { label: 'Gol', icon: <GolIcon />, color: 'primary' },
  AUTOGOL: { label: 'Autogol', icon: <AutogolIcon />, color: 'secondary' },
  TARJETA_AMARILLA: { label: 'Amarilla', icon: <YellowCardIcon />, color: 'warning' },
  TARJETA_ROJA: { label: 'Roja', icon: <RedCardIcon />, color: 'error' },
  CAMBIO: { label: 'Cambio', icon: <SwapIcon />, color: 'info' },
}

const TIPO_LABEL = {
  GOL: 'Gol', AUTOGOL: 'Autogol',
  TARJETA_AMARILLA: 'Tarjeta amarilla', TARJETA_ROJA: 'Tarjeta roja',
  CAMBIO: 'Cambio',
}

const COLORES_ACCION = {
  GOL: { base: { bg: '#dcfce7', color: '#166534', border: '#4ade80' }, sel: { bg: '#22c55e', color: '#ffffff', border: '#15803d' } },
  AUTOGOL: { base: { bg: '#ede9fe', color: '#5b21b6', border: '#a78bfa' }, sel: { bg: '#8b5cf6', color: '#ffffff', border: '#6d28d9' } },
  TARJETA_AMARILLA: { base: { bg: '#fef9c3', color: '#854d0e', border: '#facc15' }, sel: { bg: '#eab308', color: '#ffffff', border: '#a16207' } },
  TARJETA_ROJA: { base: { bg: '#fee2e2', color: '#991b1b', border: '#f87171' }, sel: { bg: '#ef4444', color: '#ffffff', border: '#b91c1c' } },
}

const PALETA_CAMBIO = {
  sale: { base: { bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5' }, sel: { bg: '#ef4444', color: '#ffffff', border: '#b91c1c' } },
  entra: { base: { bg: '#dcfce7', color: '#15803d', border: '#86efac' }, sel: { bg: '#22c55e', color: '#ffffff', border: '#15803d' } },
}

const ESTILO_EVENTO = {
  GOL: { bg: '#f0fdf4', border: '#bbf7d0', color: '#16a34a', icon: <GolIcon sx={{ fontSize: 16 }} /> },
  AUTOGOL: { bg: '#f5f3ff', border: '#ddd6fe', color: '#7c3aed', icon: <AutogolIcon sx={{ fontSize: 16 }} /> },
  TARJETA_AMARILLA: { bg: '#fefce8', border: '#fef08a', color: '#ca8a04', icon: <YellowCardIcon sx={{ fontSize: 16 }} /> },
  TARJETA_ROJA: { bg: '#fef2f2', border: '#fecaca', color: '#dc2626', icon: <RedCardIcon sx={{ fontSize: 16 }} /> },
  CAMBIO: { bg: '#eff6ff', border: '#bfdbfe', color: '#2563eb', icon: <SwapIcon sx={{ fontSize: 16 }} /> },
}

const MAX_TITULARES = 11
const MIN_TITULARES_INICIO = 7

// Reparto por defecto cuando el equipo no tiene posiciones cargadas (todo OTROS):
// 4-3-3 para que la vista de formación sea homogénea.
const FORMACION_DEFECTO = ['POR', 'DEF', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'DEL', 'DEL', 'DEL']

const accIconBtnSx = {
  width: 38, height: 38,
  border: '1px solid rgba(255,255,255,0.15)',
  bgcolor: 'rgba(255,255,255,0.06)',
  '&:hover': { bgcolor: 'rgba(255,255,255,0.14)' },
}

// Token de jugador para los diálogos de acción: el círculo lleva el número (o "DT")
// y el nombre va FUERA del círculo, debajo, para que no se pise con nada.
const JugadorBtn = ({ num, nombre, base, sel, seleccionado = false, onClick }) => {
  const colores = seleccionado ? sel : base
  return (
    <Tooltip title={`${num} · ${nombre}`}>
      <Box
        component="button"
        type="button"
        onClick={onClick}
        sx={{
          width: "100%", maxWidth: 104, borderRadius: 1.5, px: 0.5, py: 0.75,
          display: "flex", flexDirection: "column", alignItems: "center", gap: 0.5,
          cursor: "pointer", bgcolor: seleccionado ? "action.selected" : "transparent",
          border: "1px solid", borderColor: seleccionado ? colores.border : "transparent",
          transition: "all .15s",
          "&:hover": { bgcolor: "action.hover" },
        }}
      >
        <Box
          sx={{
            width: 54, height: 54, borderRadius: "50%", flexShrink: 0,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontWeight: 800, fontSize: String(num).length > 2 ? 12 : 16, lineHeight: 1,
            border: `2px solid ${colores.border}`, bgcolor: colores.bg, color: colores.color,
            boxShadow: "0 1px 4px rgba(0,0,0,0.12)", transition: "all .15s",
            "&:hover": { transform: "scale(1.06)" },
          }}
        >
          <span>{num}</span>
        </Box>
        <Box
          sx={{
            fontSize: 9, fontWeight: 700, lineHeight: 1.2, width: "100%",
            maxWidth: 96, overflow: "hidden",
            display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
            textAlign: "center", color: seleccionado ? "text.primary" : "text.secondary",
          }}
        >
          {nombre}
        </Box>
      </Box>
    </Tooltip>
  )
}

const POSICION_LABEL = {
  ARQUERO: 'Arquero',
  DEFENSOR: 'Defensor',
  MEDIOCAMPISTA: 'Centrocampista',
  DELANTERO: 'Delantero',
}
const POSICION_FILA = { ARQUERO: 0, DEFENSOR: 1, MEDIOCAMPISTA: 2, DELANTERO: 3 }

const sinAcentos = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
const textoNumero = (n) => (n === null || n === undefined || n === '' ? 'S/N' : `#${n}`)

const fmtTiempo = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

const fmtFecha = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return `${d.toLocaleDateString('es-CO', { weekday: 'short', day: '2-digit', month: 'short' })} · ${d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`
}

export default function Planilla({ selectedTorneoId }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [searchParams] = useSearchParams()
  const [selId, setSelId] = useState('')
  const [marcador, setMarcador] = useState({ local: 0, visitante: 0 })
  const [accion, setAccion] = useState(null)
  const [accForm, setAccForm] = useState({ equipo_id: '', jugador_id: '', jugador_sale_id: '', minuto: 45, nombre_sancionado: '' })
  const [crono, setCrono] = useState({ seg: 0, running: false })
  const [iniciado, setIniciado] = useState(false)
  const [formEquipo, setFormEquipo] = useState({})
  const [vistaEquipo, setVistaEquipo] = useState({})
  const [ordenLocal, setOrdenLocal] = useState({})
  const [hoverKey, setHoverKey] = useState('')
  // Cambio en dos pasos (sale → entra) para no tener dos columnas con scroll propio
  // apiladas en el fullScreen del móvil.
  const [cambioPaso, setCambioPaso] = useState(1)
  // Tap-to-swap: en táctil el HTML5 drag & drop no existe, así que se elige el jugador
  // y después el destino (otra ficha o una línea). En desktop convive con el drag.
  const [movSel, setMovSel] = useState(null) // { eqId, jugadorId }
  const arrastroRef = useRef(false)           // evita que el click post-drop mueva algo
  const [finalizarOpen, setFinalizarOpen] = useState(false)
  const [desempateForm, setDesempateForm] = useState({ tiempo_extra: false, penales_local: '', penales_visitante: '' })
  const [adicion, setAdicion] = useState(0)
  const [actaOpen, setActaOpen] = useState(false)
  const [actaForm, setActaForm] = useState({ arbitro_nombre: '', arbitro_asistente1: '', arbitro_asistente2: '', observaciones: '' })
  const navigate = useNavigate()
  const dragJugador = useRef({ eqId: null, jugadorId: null, rol: '' })
  const lastLiveRef = useRef(null)
  const liveReadyRef = useRef(false)

  const theme = useTheme()
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'))   // teléfonos
  const isTablet = useMediaQuery(theme.breakpoints.down('md'))   // teléfonos + tablets
  const [mobileTab, setMobileTab] = useState('equipos') // 'equipos' | 'resumen' | 'cambios'
  const [equipoTab, setEquipoTab] = useState('local')   // 'local' | 'visitante'

  // En móvil los botones de acción de la planilla deben medir ≥44px (targets táctiles).
  const accIconSx = { ...accIconBtnSx, width: { xs: 44, sm: 38 }, height: { xs: 44, sm: 38 } }

  // SSE real-time para cronómetro + eventos (reemplaza polling)
  usePartidoStream(selId, !!selId)

  const { data: partidos = [], isLoading: loadingPartidos } = useQuery({
    queryKey: ['partidos', selectedTorneoId],
    queryFn: () => apiGet(`/partidos?torneo_id=${selectedTorneoId}`),
    enabled: !!selectedTorneoId,
  })

  const { data: equipos = [] } = useQuery({
    queryKey: ['equipos', selectedTorneoId],
    queryFn: () => apiGet(`/equipos?torneo_id=${selectedTorneoId}`),
    enabled: !!selectedTorneoId,
  })

  const { data: partido } = useQuery({
    queryKey: ['partido', selId],
    queryFn: () => apiGet(`/partidos/${selId}`),
    enabled: !!selId,
  })

  // Reglamento del torneo desde la caché compartida de App.jsx (incluye reglas).
  const { data: torneos = [] } = useQuery({
    queryKey: ['torneos'],
    queryFn: () => apiGet('/torneos'),
    enabled: !!selectedTorneoId,
  })
  const torneo = useMemo(
    () => torneos.find((t) => String(t.id) === String(selectedTorneoId)),
    [torneos, selectedTorneoId],
  )

  const { data: eventos, isLoading: loadingEventos } = useQuery({
    queryKey: ['eventos', selId],
    queryFn: () => apiGet(`/eventos?partido_id=${selId}`),
    enabled: !!selId,
  })

  const { data: alineacion = [], isLoading: loadingAlineacion } = useQuery({
    queryKey: ['alineacion', selId],
    queryFn: () => apiGet(`/partidos/${selId}/alineacion`),
    enabled: !!selId,
  })

  const jugadoresLocalQ = useQuery({
    queryKey: ['jugadores', partido?.equipo_local_id],
    queryFn: () => apiGet(`/jugadores?equipo_id=${partido.equipo_local_id}`),
    enabled: !!selId && !!partido?.equipo_local_id,
  })
  const jugadoresVisitQ = useQuery({
    queryKey: ['jugadores', partido?.equipo_visitante_id],
    queryFn: () => apiGet(`/jugadores?equipo_id=${partido.equipo_visitante_id}`),
    enabled: !!selId && !!partido?.equipo_visitante_id,
  })

  useEffect(() => {
    if (!selId && partidos.length) {
      const param = searchParams.get('partido')
      const destino = param
        ? partidos.find((p) => String(p.id) === param)
        : partidos.find((p) => p.resultado === 'PENDIENTE')
      setSelId(String((destino || partidos[0]).id))
    }
  }, [partidos, selId, searchParams])

  // Estado local indexado por equipo, no por partido: sin este reset el texto del
  // Autocomplete, la vista Lista/Formación y el orden optimista de la formación
  // sobreviven al cambio de partido y se superponen a los datos del servidor.
  const [selIdVisto, setSelIdVisto] = useState(selId)
  if (selId !== selIdVisto) {
    setSelIdVisto(selId)
    setFormEquipo({})
    setOrdenLocal({})
    setAdicion(0)
    setMovSel(null)
  }

  // Marcador derivado de los eventos (fuente de verdad mientras el partido está pendiente).
  // Evita que un latido SSE rezagado haga "desaparecer" un gol recién registrado.
  const marcadorEventos = useMemo(() => {
    const localId = partido?.equipo_local_id
    const lista = Array.isArray(eventos) ? eventos : []
    return {
      local: lista.filter((e) => (e.tipo === 'GOL' && e.equipo_id === localId) || (e.tipo === 'AUTOGOL' && e.equipo_id !== localId)).length,
      visitante: lista.filter((e) => (e.tipo === 'GOL' && e.equipo_id !== localId) || (e.tipo === 'AUTOGOL' && e.equipo_id === localId)).length,
    }
  }, [eventos, partido?.equipo_local_id])

  const marcadorMostrado = partido?.resultado === 'PENDIENTE' ? marcadorEventos : marcador
  const fasePartido = partido?.fase
  const puedeTiempoExtra = !!fasePartido?.permite_tiempo_extra
  const puedePenales = !!fasePartido?.permite_penales
  const penaltyLocal = desempateForm.penales_local === '' ? null : Number(desempateForm.penales_local)
  const penaltyVisitante = desempateForm.penales_visitante === '' ? null : Number(desempateForm.penales_visitante)

  const marcadorMut = useMutation({
    mutationFn: ({ id, body }) => apiPost(`/partidos/${id}/marcador`, body),
    onSuccess: (data) => {
      setMarcador({ local: data.goles_local, visitante: data.goles_visitante })
      qc.setQueryData(['partido', selId], (old) => (old
        ? { ...old, goles_local: data.goles_local, goles_visitante: data.goles_visitante }
        : old))
    },
    onError: (e) => toast.show(e.message, 'error'),
  })

  const liveMut = useMutation({
    mutationFn: ({ id, body }) => apiPost(`/partidos/${id}/en_vivo`, body),
    onError: () => { },
  })

  useEffect(() => {
    if (partido) setMarcador({ local: partido.goles_local, visitante: partido.goles_visitante })
  }, [partido])

  useEffect(() => {
    if (!partido || partido.resultado !== 'PENDIENTE' || !Array.isArray(eventos)) return
    if (marcadorEventos.local === (partido.goles_local ?? 0)
      && marcadorEventos.visitante === (partido.goles_visitante ?? 0)) return
    marcadorMut.mutate({ id: partido.id, body: { goles_local: marcadorEventos.local, goles_visitante: marcadorEventos.visitante } })
  }, [marcadorEventos, eventos, partido, marcadorMut])

  useEffect(() => {
    if (!crono.running) return
    const id = setInterval(() => {
      setCrono((c) => {
        if (c.seg >= 5400) { clearInterval(id); return { seg: 5400, running: false } }
        return { ...c, seg: c.seg + 1 }
      })
    }, 1000)
    return () => clearInterval(id)
  }, [crono.running])

  useEffect(() => {
    if (!selId) return
    let active = true
    liveReadyRef.current = false
    apiGet(`/partidos/${selId}/en_vivo`)
      .then((d) => {
        if (!active) return
        lastLiveRef.current = { seg: d.seg || 0, running: !!d.running, iniciado: !!d.iniciado }
        setCrono((c) => ({ ...c, seg: d.seg || 0, running: !!d.running }))
        setIniciado(!!d.iniciado)
        liveReadyRef.current = true
      })
      .catch(() => {
        if (active) {
          lastLiveRef.current = { seg: 0, running: false, iniciado: false }
          liveReadyRef.current = true
        }
      })
    return () => { active = false }
  }, [selId])

  // Si el árbitro cambia de pestaña/app o vuelve al navegador, el intervalo local
  // se atrasa (throttling) o se pierde. Al recuperar visibilidad se resincroniza
  // con el tiempo autoritativo del servidor (seg_actual), que sigue corriendo.
  useEffect(() => {
    if (!selId || !partido || partido.resultado !== 'PENDIENTE') return
    const resync = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return
      apiGet(`/partidos/${selId}/en_vivo`)
        .then((d) => {
          const seg = d.seg || 0
          const running = !!d.running
          const ini = !!d.iniciado
          lastLiveRef.current = { seg, running, iniciado: ini }
          setCrono((c) => ({ ...c, seg, running }))
          setIniciado(ini)
        })
        .catch(() => { })
    }
    document.addEventListener('visibilitychange', resync)
    window.addEventListener('focus', resync)
    return () => {
      document.removeEventListener('visibilitychange', resync)
      window.removeEventListener('focus', resync)
    }
  }, [selId, partido?.resultado])

  useEffect(() => {
    if (!liveReadyRef.current) return
    if (!selId || !partido || partido.resultado !== 'PENDIENTE') return
    const cur = { seg: crono.seg, running: crono.running, iniciado }
    const prev = lastLiveRef.current
    const onlySeg = prev && prev.seg !== cur.seg && prev.running === cur.running && prev.iniciado === cur.iniciado
    if (onlySeg && cur.seg % 10 !== 0) return
    if (prev && prev.seg === cur.seg && prev.running === cur.running && prev.iniciado === cur.iniciado) return
    lastLiveRef.current = cur
    liveMut.mutate({ id: Number(selId), body: cur })
  }, [crono.seg, crono.running, iniciado, selId, partido?.resultado, liveMut, partido])

  const eventoMut = useMutation({
    mutationFn: (body) => apiPost('/eventos', body),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries(['eventos', selId])
      if (vars?.tipo === 'CAMBIO') {
        // El CAMBIO también mueve la lineup en el backend (titular sale/entra), así
        // que hay que refrescarla además de los eventos.
        qc.invalidateQueries(['alineacion', selId])
        setAccion(null)
        toast.show('Cambio registrado', 'success')
        return
      }
      // Goles y tarjetas: el diálogo queda abierto para encadenar varias acciones
      // del mismo tipo sin reabrirlo en cada registración.
      setAccForm((f) => ({ ...f, jugador_id: '', jugador_sale_id: '', minuto: minutoCrono(), minuto_editado: false }))
      toast.show('Acción registrada', 'success')
    },
    onError: (e) => toast.show(e.message, 'error'),
  })

  const borrarEventoMut = useMutation({
    mutationFn: (id) => apiDelete(`/eventos/${id}`),
    onSuccess: () => { qc.invalidateQueries(['eventos', selId]); qc.invalidateQueries(['alineacion', selId]); toast.show('Acción eliminada', 'success') },
    onError: (e) => toast.show(e.message, 'error'),
  })

  const actaMut = useMutation({
    mutationFn: ({ id, body }) => apiPost(`/partidos/${id}/acta`, body),
    onSuccess: () => {
      qc.invalidateQueries(['partidos', selectedTorneoId])
      toast.show('Datos del acta guardados', 'success')
      setActaOpen(false)
    },
    onError: (e) => toast.show(e.message, 'error'),
  })

  const abrirActa = () => {
    setActaForm({
      arbitro_nombre: partido?.arbitro_nombre || '',
      arbitro_asistente1: partido?.arbitro_asistente1 || '',
      arbitro_asistente2: partido?.arbitro_asistente2 || '',
      observaciones: partido?.observaciones || '',
    })
    setActaOpen(true)
  }

  const finalizarMut = useMutation({
    mutationFn: ({ id, body }) => apiPost(`/partidos/${id}/resultado`, body),
    onSuccess: () => {
      qc.invalidateQueries(['partidos', selectedTorneoId]); qc.invalidateQueries(['tabla', selectedTorneoId]); qc.invalidateQueries(['resumen']); qc.invalidateQueries(['eventos', selId])
      setCrono({ seg: 0, running: false })
      setIniciado(false)
      lastLiveRef.current = { seg: 0, running: false, iniciado: false }
      liveMut.mutate({ id: Number(selId), body: { seg: 0, running: false, iniciado: false } })
      toast.show('Resultado guardado', 'success')
    },
    onError: (e) => toast.show(e.message, 'error'),
  })

  const abrirFinalizar = () => {
    setDesempateForm({
      tiempo_extra: !!partido?.tiempo_extra,
      penales_local: partido?.penales_local ?? '',
      penales_visitante: partido?.penales_visitante ?? '',
    })
    setFinalizarOpen(true)
  }

  const alinearMut = useMutation({
    mutationFn: ({ jugadorId, titular, numeroCamiseta }) => {
      const body = { jugador_id: jugadorId, titular }
      if (numeroCamiseta !== undefined) body.numero_camiseta = numeroCamiseta
      return apiPost(`/partidos/${selId}/alineacion`, body)
    },
    onSuccess: () => { qc.invalidateQueries(['alineacion', selId]) },
    onError: (e) => toast.show(e.message, 'error'),
  })

  const desalinearMut = useMutation({
    mutationFn: (jugadorId) => apiDelete(`/partidos/${selId}/alineacion/${jugadorId}`),
    onSuccess: () => { qc.invalidateQueries(['alineacion', selId]) },
    onError: (e) => toast.show(e.message, 'error'),
  })

  // Carga masiva: reemplaza ~4 toques por jugador (88 por partido) por uno solo.
  // El backend responde con éxito parcial, así que un jugador rechazado no aborta el resto.
  const bulkMut = useMutation({
    mutationFn: (body) => apiPost(`/partidos/${selId}/alineacion/bulk`, body),
    onSuccess: (res) => {
      qc.invalidateQueries(['alineacion', selId])
      const { total_agregados: n, total_omitidos: k, omitidos = [] } = res || {}
      if (k) {
        const detalle = omitidos.slice(0, 3).map((o) => `${o.nombre || o.jugador_id}: ${o.motivo}`).join(' · ')
        toast.show(`${n} cargado(s), ${k} sin cargar — ${detalle}${k > 3 ? '…' : ''}`, 'warning')
      } else {
        toast.show(`${n} jugador(es) cargado(s)`, 'success')
      }
    },
    onError: (e) => toast.show(e.message, 'error'),
  })

  // Partido previo del mismo equipo (el último ya disputado) para copiar su lista.
  const partidoPrevioDe = (equipoId) => {
    if (!partido) return null
    return partidos
      .filter((p) => String(p.id) !== String(partido.id)
        && p.resultado !== 'PENDIENTE'
        && (String(p.equipo_local_id) === String(equipoId) || String(p.equipo_visitante_id) === String(equipoId))
        && (p.jornada ?? 0) < (partido.jornada ?? 0))
      .sort((a, b) => (b.jornada ?? 0) - (a.jornada ?? 0))[0] || null
  }

  const cargarPlantel = (equipoId) => {
    const restantes = Math.max(0, MAX_TITULARES - titularesDe(equipoId))
    if (!restantes) {
      toast.show('Ya tenés los 11 titulares de este equipo.', 'info')
      return
    }
    const candidatos = plantelDe(equipoId).filter((j) => j.activo && !alineacionMap[j.id]).slice(0, restantes)
    if (!candidatos.length) {
      toast.show('No quedan jugadores activos para convocar.', 'warning')
      return
    }
    bulkMut.mutate({ jugadores: candidatos.map((j) => ({ jugador_id: j.id, titular: true })) })
  }

  const copiarPrevio = async (equipoId) => {
    const previo = partidoPrevioDe(equipoId)
    if (!previo) {
      toast.show('Este equipo no tiene partidos anteriores en el torneo.', 'info')
      return
    }
    let linea
    try {
      linea = await apiGet(`/partidos/${previo.id}/alineacion`)
    } catch (e) {
      toast.show(e.message, 'error')
      return
    }
    // El endpoint devuelve la lineup de LOS DOS equipos del partido previo:
    // hay que filtrar por el equipo que se está copiando o el bulk rechaza la mitad.
    const yaEstan = alineacionMap
    const nuevos = (linea || []).filter((r) => String(r.equipo_id) === String(equipoId) && !yaEstan[r.jugador_id])
    if (!nuevos.length) {
      toast.show(`La lista de ${eqName(equipoId)} en la jornada ${previo.jornada} ya está toda cargada.`, 'info')
      return
    }
    const quedan = Math.max(0, MAX_TITULARES - titularesDe(equipoId))
    const titularesPrevios = nuevos.filter((r) => r.titular).length
    if (quedan < titularesPrevios) {
      toast.show(`La jornada ${previo.jornada} tenía ${titularesPrevios} titulares y solo entran ${quedan}. Ajustá la lista.`, 'warning')
    }
    bulkMut.mutate({
      // Copiar alineación previa no reasigna el dorsal base del jugador; solo
      // replica la convocatoria/números de ese partido.
      actualizar_dorsal_base: false,
      jugadores: nuevos
        .sort((a, b) => (a.posicion_orden ?? 999) - (b.posicion_orden ?? 999))
        .map((r) => ({
          jugador_id: r.jugador_id,
          titular: quedan > 0 && r.titular,
          ...(r.numero_camiseta != null ? { numero_camiseta: r.numero_camiseta } : {}),
          ...(r.posicion_tactica ? { posicion_tactica: r.posicion_tactica } : {}),
          ...(r.posicion_orden != null ? { posicion_orden: r.posicion_orden } : {}),
        })),
    })
  }

  const ordenMut = useMutation({
    mutationFn: ({ equipoId, items }) => apiPost(`/partidos/${selId}/alineacion/orden`, { equipo_id: equipoId, items }),
    onSuccess: () => { qc.invalidateQueries(['alineacion', selId]) },
    onError: (e) => {
      setOrdenLocal({})
      toast.show(e.message, 'error')
    },
  })

  const eqName = (id) => equipos.find((x) => String(x.id) === String(id))?.nombre || `Equipo #${id}`
  const tecnicoDe = (id) => equipos.find((x) => String(x.id) === String(id))?.tecnico_nombre || null
  // El backend exige nombre_sancionado no vacío para sancionar a un técnico
  // (evento_routes.py), así que 'DT' o el rótulo no sirven: hay que pedirlo.
  const nombreTecnicoDe = (id) => {
    const n = (tecnicoDe(id) || '').trim()
    return !n || n.toUpperCase() === 'DT' ? '' : n
  }
  const [label, color] = partido ? (RESULTADOS[partido.resultado] || [partido.resultado, 'default']) : ['', 'default']
  const editable = partido?.resultado === 'PENDIENTE'
  const plantelLocal = jugadoresLocalQ.data || []
  const plantelVisit = jugadoresVisitQ.data || []

  const alineacionMap = {}
  alineacion.forEach((a) => { alineacionMap[a.jugador_id] = a })

  const numCamiseta = (j, al) => (al ? (al.numero_camiseta ?? j.numero_camiseta) : j.numero_camiseta)

  const plantelDe = (equipoId) => (Number(equipoId) === partido?.equipo_local_id ? plantelLocal : plantelVisit)
  const nombreDe = (id, equipoId) => plantelDe(equipoId).find((j) => j.id === id)?.nombre || `#${id}`
  const convocadosDe = (equipoId) => plantelDe(equipoId)
    .filter((j) => alineacionMap[j.id])
    .sort((a, b) => {
      if (alineacionMap[a.id].titular !== alineacionMap[b.id].titular) return alineacionMap[a.id].titular ? -1 : 1
      return a.nombre.localeCompare(b.nombre)
    })

  const amarillasDe = (jugadorId) => (eventos || [])
    .filter((e) => e.jugador_id === jugadorId && e.tipo === 'TARJETA_AMARILLA').length
  // Roja directa o doble amarilla (expulsión)
  const rojaDe = (jugadorId) => (eventos || [])
    .some((e) => e.jugador_id === jugadorId && e.tipo === 'TARJETA_ROJA') || amarillasDe(jugadorId) >= 2

  const titularesDe = (equipoId) => convocadosDe(equipoId).filter((j) => alineacionMap[j.id]?.titular).length
  const faltantesInicio = partido
    ? [partido.equipo_local_id, partido.equipo_visitante_id]
      .map((eqId) => ({ eqId, faltan: MIN_TITULARES_INICIO - titularesDe(eqId) }))
      .filter((x) => x.faltan > 0)
    : []
  const planillaCompleta = faltantesInicio.length === 0
  // Visible siempre, no solo en el toast de 3,5s que se borra al tocar Iniciar.
  const totalFaltantes = faltantesInicio.reduce((n, x) => n + x.faltan, 0)
  const detalleFaltantes = faltantesInicio
    .map(({ eqId, faltan }) => `${eqName(eqId)}: faltan ${faltan} titular${faltan === 1 ? '' : 'es'}`)
    .join('  ·  ')

  const expulsados = useMemo(() => {
    const contAmarillas = {}
    const set = new Set()
      ; (eventos || []).forEach((e) => {
        if (!e.jugador_id) return
        if (e.tipo === 'TARJETA_ROJA') set.add(e.jugador_id)
        if (e.tipo === 'TARJETA_AMARILLA') contAmarillas[e.jugador_id] = (contAmarillas[e.jugador_id] || 0) + 1
      })
    Object.entries(contAmarillas).forEach(([id, n]) => { if (n >= 2) set.add(Number(id)) })
    return set
  }, [eventos])

  const cambiosPorEquipo = useMemo(() => {
    const m = {}
      ; (eventos || []).forEach((e) => { if (e.tipo === 'CAMBIO') m[e.equipo_id] = (m[e.equipo_id] || 0) + 1 })
    return m
  }, [eventos])

  // Jugadores que ya salieron de la cancha por un cambio: no pueden reingresar
  // en el mismo partido (regla IFAB). Si se borra el cambio, se liberan.
  const salieronDelPartido = useMemo(() => {
    const set = new Set()
      ; (eventos || []).forEach((e) => {
        if (e.tipo === 'CAMBIO' && e.jugador_sale_id) set.add(e.jugador_sale_id)
      })
    return set
  }, [eventos])

  // Reglamento: cantidad de cambios y ventanas por equipo. Cada minuto distinto
  // con cambios registrados cuenta como una ventana (los cambios simultáneos
  // del mismo minuto comparten ventana).
  const maxCambios = Math.max(0, Number(torneo?.reglas?.cambios_cantidad ?? 5))
  const maxVentanas = Math.max(1, Number(torneo?.reglas?.ventanas_cambios ?? 3))
  const cambiosDe = (equipoId) => cambiosPorEquipo[equipoId] || 0
  const ventanasPorEquipo = useMemo(() => {
    const m = {}
      ; (eventos || []).forEach((e) => {
        if (e.tipo !== 'CAMBIO') return
        if (!m[e.equipo_id]) m[e.equipo_id] = []
        if (!m[e.equipo_id].includes(e.minuto)) m[e.equipo_id].push(e.minuto)
      })
    return m
  }, [eventos])
  const ventanasDe = (equipoId) => ventanasPorEquipo[equipoId] || []
  const sinCambiosDisponibles = (equipoId) => cambiosDe(equipoId) >= maxCambios

  const lineaEventos = useMemo(() => {
    if (!partido) return []
    const localId = partido.equipo_local_id
    return [...(eventos || [])]
      .sort((a, b) => a.minuto - b.minuto || (a.id || 0) - (b.id || 0))
      .reduce((acc, ev) => {
        const prev = acc[acc.length - 1]?.score || { l: 0, v: 0 }
        const s = { ...prev }
        const golLocal = (ev.tipo === 'GOL' && ev.equipo_id === localId) || (ev.tipo === 'AUTOGOL' && ev.equipo_id !== localId)
        if (golLocal) s.l++
        else if (ev.tipo === 'GOL' || ev.tipo === 'AUTOGOL') s.v++
        acc.push({ ev, score: s })
        return acc
      }, [])
  }, [eventos, partido])

  // Jugadores EN CANCHA: los titulares de la alineación, menos los expulsados.
  // NO se replayean los eventos CAMBIO: el backend ya mueve titular al registrar el
  // cambio, y volver a aplicarlos metería de vuelta al jugador ya sustituido
  // (A→B y después B→C devolverían a B a la cancha).
  const enCanchaDe = (equipoId) => {
    const conv = convocadosDe(equipoId)
    const enCancha = new Set(conv.filter((j) => alineacionMap[j.id].titular).map((j) => j.id))
    return conv.filter((j) => enCancha.has(j.id) && !expulsados.has(j.id))
  }
  const alBancoDe = (equipoId) => {
    const plantel = plantelDe(equipoId)
    const enCanchaIds = new Set(enCanchaDe(equipoId).map((j) => j.id))
    const numerosEnCancha = new Set(
      enCanchaDe(equipoId).map((j) => numCamiseta(j, alineacionMap[j.id]))
    )
    return plantel
      .filter((j) => j.activo && !enCanchaIds.has(j.id) && !expulsados.has(j.id) && !salieronDelPartido.has(j.id))
      .filter((j) => (numCamiseta(j, alineacionMap[j.id]) == null || !numerosEnCancha.has(numCamiseta(j, alineacionMap[j.id]))))
  }

  const half = crono.seg >= 2700 ? 2 : 1
  const minutoCrono = () => (half === 1
    ? Math.max(1, Math.ceil(crono.seg / 60))
    : 45 + Math.max(1, Math.ceil((crono.seg - 2700) / 60)))
  // Si el usuario no tocó el minuto, se recalcula al enviar: si no quedaba congelado
  // con el valor de apertura del diálogo y dudar 3 minutos fechaba mal la acción.
  const minutoEnvio = () => (accForm.minuto_editado ? Number(accForm.minuto) || 0 : minutoCrono())

  const abrirAccion = (tipo, equipoId) => {
    if (!iniciado) {
      toast.show('El partido aún no ha iniciado. Pulsa Iniciar para registrar acciones.', 'info')
      return
    }
    if (tipo === 'CAMBIO' && sinCambiosDisponibles(equipoId)) {
      toast.show(`Ese equipo ya usó los ${maxCambios} cambios permitidos por el reglamento del torneo.`, 'error')
      return
    }
    const esTarjeta = tipo === 'TARJETA_AMARILLA' || tipo === 'TARJETA_ROJA'
    setAccForm({
      equipo_id: String(equipoId),
      jugador_id: '',
      jugador_sale_id: '',
      minuto: minutoCrono(),
      minuto_editado: false,
      nombre_sancionado: esTarjeta ? nombreTecnicoDe(equipoId) : '',
    })
    setAccion(tipo)
    setCambioPaso(1)
  }

  const toggleCrono = () => {
    if (!crono.running) {
      if (!planillaCompleta) {
        // En vez de un toast que se borra, lleva al usuario al equipo que falta.
        const primero = faltantesInicio[0]?.eqId
        if (partido && primero != null) {
          setEquipoTab(String(primero) === String(partido.equipo_local_id) ? 'local' : 'visitante')
          setMobileTab('equipos')
        }
        toast.show(`No se puede iniciar: la planilla está incompleta. Cada equipo debe tener ${MIN_TITULARES_INICIO} titulares. ${detalleFaltantes}`, 'error')
        return
      }
      setIniciado(true)
    }
    setCrono((c) => ({ ...c, running: !c.running }))
  }

  const resetCrono = () => {
    setIniciado(false)
    setCrono({ seg: 0, running: false })
  }

  // Salto explícito al segundo tiempo: posiciona el reloj en 45' y lo deja
  // corriendo. Antes había que esperar a que pasara de 45' para que cambiara solo.
  const inicioSegundoTiempo = () => {
    if (!iniciado || half !== 1) return
    if (!window.confirm('¿Iniciar el segundo tiempo? El reloj salta a 45\' y sigue corriendo.')) return
    setCrono({ seg: 2700, running: true })
  }

  const registrarRapido = (jugadorId) => {
    if (!accion || accion === 'CAMBIO') return
    eventoMut.mutate({
      partido_id: Number(selId),
      tipo: accion,
      equipo_id: Number(accForm.equipo_id),
      minuto: minutoEnvio(),
      jugador_id: jugadorId ? Number(jugadorId) : null,
    })
  }

  const registrarTecnico = (equipoId, tipo) => {
    if (!iniciado) {
      toast.show('El partido aún no ha iniciado. Pulsa Iniciar para registrar acciones.', 'info')
      return
    }
    const nombre = (accForm.nombre_sancionado || '').trim()
    if (!nombre) {
      toast.show('Cargá el nombre del técnico para poder registrar la tarjeta.', 'error')
      return
    }
    if (!window.confirm(`¿Tarjeta ${tipo === 'TARJETA_AMARILLA' ? 'AMARILLA' : 'ROJA'} al DT de ${eqName(equipoId)} (${nombre})?`)) return
    eventoMut.mutate({
      partido_id: Number(selId),
      tipo,
      equipo_id: Number(equipoId),
      minuto: minutoEnvio(),
      tipo_sancionado: 'TECNICO',
      nombre_sancionado: nombre,
    })
  }

  const confirmarCambio = () => {
    const sale = Number(accForm.jugador_sale_id)
    const entra = Number(accForm.jugador_id)
    if (!sale || !entra) {
      toast.show('Selecciona el jugador que sale y el que entra', 'error')
      return
    }
    if (sale === entra) {
      toast.show('El jugador que sale y el que entra deben ser distintos', 'error')
      return
    }
    if (salieronDelPartido.has(entra)) {
      toast.show('Ese jugador ya salió de la cancha en este partido y no puede reingresar.', 'error')
      return
    }
    const equipoId = Number(accForm.equipo_id)
    if (sinCambiosDisponibles(equipoId)) {
      toast.show(`Ese equipo ya usó los ${maxCambios} cambios permitidos por el reglamento del torneo.`, 'error')
      return
    }
    const minuto = minutoEnvio()
    const ventanas = ventanasDe(equipoId)
    if (!ventanas.includes(minuto) && ventanas.length >= maxVentanas) {
      toast.show(`Ventanas agotadas (${maxVentanas}). Este cambio debe registrarse en un minuto ya usado: ${[...ventanas].sort((a, b) => a - b).map((m) => `${m}'`).join(', ')}.`, 'error')
      return
    }
    eventoMut.mutate({
      partido_id: Number(selId),
      tipo: 'CAMBIO',
      equipo_id: equipoId,
      minuto,
      jugador_id: entra,
      jugador_sale_id: sale,
    })
  }

  const anularGol = (equipoId) => {
    const goles = (eventos || [])
      .filter((e) => {
        if (e.tipo === 'GOL') return e.equipo_id === equipoId
        if (e.tipo === 'AUTOGOL') return e.equipo_id !== equipoId
        return false
      })
      .sort((a, b) => (b.minuto - a.minuto) || ((b.id || 0) - (a.id || 0)))
    const ultimo = goles[0]
    if (!ultimo) {
      toast.show('No hay goles registrados para este equipo', 'info')
      return
    }
    const jugador = ultimo.jugador_id ? nombreDe(ultimo.jugador_id, ultimo.equipo_id) : 'sin jugador'
    const esGol = ultimo.tipo === 'GOL'
    if (window.confirm(`¿Anular el ${esGol ? 'gol' : 'autogol'} de ${jugador} al minuto ${ultimo.minuto}'?`)) {
      borrarEventoMut.mutate(ultimo.id)
    }
  }

  const anularGolModal = () => {
    const equipoId = Number(accForm.equipo_id) || partido?.equipo_local_id
    setAccion(null)
    anularGol(equipoId)
  }

  if (!selectedTorneoId) return <Alert severity="info">Selecciona un torneo para planillar partidos.</Alert>
  if (loadingPartidos) return <Box sx={{ display: 'flex', justifyContent: 'center', p: 8 }}><CircularProgress /></Box>

  return (
    <Box>
      <Card elevation={0} sx={{ mb: 2, p: { xs: 2, sm: 2.5 }, borderRadius: 2.5, boxShadow: '0 1px 3px rgba(0,0,0,0.05)', border: '1px solid', borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', xl: 'row' }, gap: 2, alignItems: { xl: 'center' }, justifyContent: 'space-between' }}>
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.75, flexWrap: 'wrap' }}>
              <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.6, px: 1, py: 0.3, borderRadius: 1, bgcolor: 'rgba(0,104,70,0.1)', color: '#006846', fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                <Box component="span" sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#006846', animation: 'torneoPulse 1.6s ease-in-out infinite' }} />
                Transmisión oficial
              </Box>
              {partido && (
                <Box component="span" sx={{ fontFamily: 'JetBrains Mono, Menlo, monospace', fontSize: 11, fontWeight: 600, color: 'text.secondary' }}>
                  ACTA REF-{new Date().getFullYear()}-{String(partido.id).padStart(4, '0')}
                </Box>
              )}
            </Box>
            <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>Planilla de Juego</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25, maxWidth: 620, display: { xs: 'none', sm: 'block' } }}>
              Control reglamentario en tiempo real · Convocatorias, alineaciones, goles, tarjetas y cambios IFAB.
            </Typography>
          </Box>

          <Box sx={{ display: 'flex', alignItems: { sm: 'center' }, gap: 1, flexWrap: 'wrap', width: { xs: '100%', xl: 'auto' } }}>
            <Box sx={{ flex: { xs: '1 1 100%', sm: '1 1 auto', xl: '0 1 auto' } }}>
              <Typography variant="caption" sx={{ textTransform: 'uppercase', fontWeight: 800, color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
                <StadiumIcon sx={{ fontSize: 13, color: 'primary.main' }} /> Partido activo
              </Typography>
              <FormControl size="small" fullWidth>
                <Select value={selId} onChange={(e) => setSelId(e.target.value)} sx={{ bgcolor: 'background.default', borderRadius: 1.5, fontSize: 13, minWidth: { sm: 300 } }}>
                  {partidos.map((p) => (
                    <MenuItem key={p.id} value={String(p.id)}>
                      {`J${p.jornada} · ${eqName(p.equipo_local_id)} vs ${eqName(p.equipo_visitante_id)}`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>
            <Box sx={{ display: { xs: 'grid', sm: 'flex' }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))' }, gap: 1, width: { xs: '100%', sm: 'auto' } }}>
              <Button variant="outlined" startIcon={<PdfIcon />} disabled={!partido} onClick={() => partido && navigate(`/acta/${partido.id}`)} sx={{ textTransform: 'none', fontWeight: 700, height: { xs: 44, sm: 40 }, borderRadius: 1.5, minWidth: 0 }}>
                Acta<Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>&nbsp;de Partido</Box>
              </Button>
              {editable && partido && (
                <Button variant="outlined" color="secondary" startIcon={<TuneIcon />} onClick={abrirActa} sx={{ textTransform: 'none', fontWeight: 700, height: { xs: 44, sm: 40 }, borderRadius: 1.5, minWidth: 0 }}>
                  Datos<Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>&nbsp;del acta</Box>
                </Button>
              )}
              {editable && !finalizarMut.isPending && (
                <Button variant="contained" startIcon={<VerifiedIcon />} onClick={abrirFinalizar} sx={{ textTransform: 'none', fontWeight: 700, height: { xs: 44, sm: 40 }, borderRadius: 1.5, minWidth: 0, gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
                  Finalizar
                </Button>
              )}
            </Box>
          </Box>
        </Box>
      </Card>

      {!partido ? (
        <Alert severity="info">Selecciona un partido.</Alert>
      ) : partidos.length === 0 ? (
        <Alert severity="info">No hay partidos en este torneo.</Alert>
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Card elevation={0} sx={{ borderRadius: 3, overflow: 'hidden', boxShadow: '0 16px 40px rgba(15,23,42,0.25)' }}>
            <Box bgcolor="#111827" color="#fff">
              <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.25, bgcolor: '#1f2937', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                  {editable ? (
                    <Chip size="small" label={iniciado ? '● EN CURSO' : 'SIN INICIAR'}
                      sx={{ bgcolor: iniciado ? '#059669' : '#374151', color: iniciado ? '#022c22' : '#d1d5db', fontWeight: 800, letterSpacing: '0.04em', ...(iniciado ? { animation: 'torneoPulse 1.6s ease-in-out infinite' } : {}) }} />
                  ) : (
                    <Chip size="small" label={label} color={color} />
                  )}
                  {editable && !planillaCompleta && (
                    <Chip size="small" icon={<WarningAmberIcon sx={{ fontSize: 15, color: '#fdba74 !important' }} />}
                      label={`Faltan ${totalFaltantes} titular${totalFaltantes === 1 ? '' : 'es'}`}
                      title={detalleFaltantes}
                      sx={{ bgcolor: '#7c2d12', color: '#fed7aa', fontWeight: 800, letterSpacing: '0.02em' }} />
                  )}
                  <Chip size="small" label={`Jornada ${partido.jornada} · ${partido.locacion?.nombre || 'Sede por definir'}`} sx={{ bgcolor: 'rgba(255,255,255,0.10)', color: '#fff' }} />
                  {partido.fecha_programada && (
                    <Chip size="small" label={fmtFecha(partido.fecha_programada)} sx={{ bgcolor: 'rgba(255,255,255,0.10)', color: '#fff' }} />
                  )}
                </Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Chip size="small" label={partido.arbitro_nombre ? `Árbitro: ${partido.arbitro_nombre}` : 'Árbitro por designar (AFA)'} sx={{ bgcolor: 'rgba(255,255,255,0.08)', color: '#cbd5e1' }} />
                  <Chip size="small" label={iniciado ? '● SINCRONIZADO' : 'CONECTADO'}
                    sx={{ bgcolor: 'rgba(16,185,129,0.15)', color: '#34d399', fontFamily: 'JetBrains Mono, Menlo, monospace', letterSpacing: '0.05em', fontWeight: 700 }} />
                </Box>
              </Box>

              {/* En móvil se muestra un equipo por vez: primero el marcador y luego el bloque elegido */}
              <Box sx={{ display: { xs: 'flex', sm: 'none' }, px: 2, pt: 2 }}>
                <ToggleButtonGroup fullWidth size="small" exclusive value={equipoTab}
                  onChange={(_, v) => { if (v) setEquipoTab(v) }}
                  sx={{ bgcolor: 'rgba(255,255,255,0.08)', borderRadius: 2, p: 0.5 }}>
                  <ToggleButton value="local"
                    sx={{ color: '#e2e8f0', border: 0, py: 1.25, px: 1, textTransform: 'none', fontWeight: 800, fontSize: 12, minWidth: 0, '&.Mui-selected': { bgcolor: '#dc2626', color: '#fff', '&:hover': { bgcolor: '#b91c1c' } } }}>
                    <Box component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                      {eqName(partido.equipo_local_id)}
                    </Box>
                  </ToggleButton>
                  <ToggleButton value="visitante"
                    sx={{ color: '#e2e8f0', border: 0, py: 1.25, px: 1, textTransform: 'none', fontWeight: 800, fontSize: 12, minWidth: 0, '&.Mui-selected': { bgcolor: '#2563eb', color: '#fff', '&:hover': { bgcolor: '#1d4ed8' } } }}>
                    <Box component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                      {eqName(partido.equipo_visitante_id)}
                    </Box>
                  </ToggleButton>
                </ToggleButtonGroup>
              </Box>

              <Box sx={{ px: { xs: 2, sm: 4 }, py: { xs: 3, sm: 4 }, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'center', justifyContent: 'space-between', gap: 3 }}>
                <Box sx={{ flex: 1, width: '100%', textAlign: { xs: 'center', sm: 'left' }, display: { xs: equipoTab === 'local' ? 'block' : 'none', sm: 'block' }, order: { xs: 1, sm: 0 } }}>
                  <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#94a3b8' }}>Club Atlético</Typography>
                  <Typography variant="h5" fontWeight={900} color="#fff" sx={{ textTransform: 'uppercase', letterSpacing: '-0.01em' }}>{eqName(partido.equipo_local_id)}</Typography>
                  {editable && (
                    <Box sx={{ display: 'flex', gap: 0.75, mt: 1, justifyContent: { xs: 'center', sm: 'flex-start' } }}>
                      <Tooltip title={iniciado ? 'Registrar gol' : 'Inicia el partido para registrar acciones'}>
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado} onClick={() => abrirAccion('GOL', partido.equipo_local_id)}>
                            <GolIcon sx={{ color: '#4ade80', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={iniciado ? 'Registrar tarjeta' : 'Inicia el partido para registrar acciones'}>
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado} onClick={() => abrirAccion('TARJETA_AMARILLA', partido.equipo_local_id)}>
                            <YellowCardIcon sx={{ color: '#facc15', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={!iniciado ? 'Inicia el partido para registrar acciones' : sinCambiosDisponibles(partido.equipo_local_id) ? `Sin cambios disponibles: ya usó ${maxCambios} de ${maxCambios}` : `Registrar cambio (${maxCambios - cambiosDe(partido.equipo_local_id)} de ${maxCambios} disponibles)`}>
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado || sinCambiosDisponibles(partido.equipo_local_id)} onClick={() => abrirAccion('CAMBIO', partido.equipo_local_id)}>
                            <SwapIcon sx={{ color: '#60a5fa', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Anular último gol de este equipo">
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado} onClick={() => anularGol(partido.equipo_local_id)}>
                            <UndoIcon sx={{ color: '#f87171', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Box>
                  )}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 1, justifyContent: { xs: 'center', sm: 'flex-start' }, flexWrap: 'wrap' }}>
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.4, borderRadius: 1, bgcolor: 'rgba(255,255,255,0.08)', color: '#cbd5e1', fontSize: 11, fontWeight: 700 }}>
                      <EmojiPeopleIcon sx={{ fontSize: 13 }} /> DT: {tecnicoDe(partido.equipo_local_id) || 'Sin registrar'}
                    </Box>
                    <Typography component="span" sx={{ fontSize: 10.5, color: '#94a3b8', display: { xs: 'none', sm: 'block' } }}>
                      Las tarjetas al DT se registran desde el botón de tarjeta, junto a los jugadores.
                    </Typography>
                  </Box>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', px: { xs: 2, sm: 4 }, py: 2, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', order: { xs: 0, sm: 1 }, width: { xs: '100%', sm: 'auto' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, sm: 3 } }}>
                    <Typography variant="h2" fontWeight={900} color="#fff" sx={{ fontSize: { xs: 48, sm: 60 }, lineHeight: 1.05 }}>{marcadorMostrado.local}</Typography>
                    <Typography variant="h3" fontWeight={300} color="#4b5563">–</Typography>
                    <Typography variant="h2" fontWeight={900} color="#fff" sx={{ fontSize: { xs: 48, sm: 60 }, lineHeight: 1.05 }}>{marcadorMostrado.visitante}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5 }}>
                    <Chip size="small" icon={<AccessTimeIcon sx={{ fontSize: '0.9rem !important' }} />}
                      label={iniciado
                        ? `${fmtTiempo(crono.seg)} ${adicion > 0 ? `(+${adicion}')` : ''}`
                        : 'Sin iniciar'}
                      sx={{
                        bgcolor: iniciado ? '#1e3a8a' : '#1f2937',
                        color: iniciado ? '#93c5fd' : '#6b7280',
                        fontFamily: 'JetBrains Mono, Menlo, monospace', fontWeight: 700,
                      }} />
                    <Chip size="small" label={half === 1 ? '1T' : '2T'} sx={{ bgcolor: '#334155', color: '#e2e8f0', fontFamily: 'JetBrains Mono, Menlo, monospace', fontWeight: 700 }} />
                    <Chip size="small" label={`+${adicion}' ADICIÓN`}
                      onClick={() => setAdicion((a) => (a === 0 ? 4 : a === 4 ? 6 : 0))}
                      sx={{ bgcolor: '#334155', color: '#6ee7b7', fontFamily: 'JetBrains Mono, Menlo, monospace', fontWeight: 700, cursor: 'pointer', '&:hover': { bgcolor: '#48738f' } }} />
                    {editable && (
                      <>
                        <Tooltip title={crono.running ? 'Pausar' : (iniciado ? 'Reanudar' : (planillaCompleta ? 'Iniciar partido' : 'Planilla incompleta: faltan titulares en algún equipo'))}>
                          <IconButton size="small" sx={{ color: '#fff', '&:hover': { bgcolor: '#374151' }, width: { xs: 44, sm: 34 }, height: { xs: 44, sm: 34 } }}
                            onClick={toggleCrono}>
                            {crono.running ? <PauseIcon fontSize="small" /> : <PlayIcon fontSize="small" />}
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Reiniciar cronómetro">
                          <IconButton size="small" color="error" sx={{ width: { xs: 44, sm: 34 }, height: { xs: 44, sm: 34 } }} onClick={resetCrono}>
                            <ReplayIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {iniciado && half === 1 && (
                          <Tooltip title="Iniciar segundo tiempo (salto a 45')">
                            <IconButton size="small" sx={{ color: '#fff', '&:hover': { bgcolor: '#374151' }, width: { xs: 44, sm: 34 }, height: { xs: 44, sm: 34 } }}
                              onClick={inicioSegundoTiempo}>
                              <SkipNextIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </>
                    )}
                  </Box>
                </Box>

                <Box sx={{ flex: 1, width: '100%', textAlign: { xs: 'center', sm: 'right' }, display: { xs: equipoTab === 'visitante' ? 'block' : 'none', sm: 'block' }, order: { xs: 1, sm: 2 } }}>
                  <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#94a3b8' }}>Club Deportivo</Typography>
                  <Typography variant="h5" fontWeight={900} color="#fff" sx={{ textTransform: 'uppercase', letterSpacing: '-0.01em' }}>{eqName(partido.equipo_visitante_id)}</Typography>
                  {editable && (
                    <Box sx={{ display: 'flex', gap: 0.75, mt: 1, justifyContent: { xs: 'center', sm: 'flex-end' } }}>
                      <Tooltip title={iniciado ? 'Registrar gol' : 'Inicia el partido para registrar acciones'}>
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado} onClick={() => abrirAccion('GOL', partido.equipo_visitante_id)}>
                            <GolIcon sx={{ color: '#4ade80', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={iniciado ? 'Registrar tarjeta' : 'Inicia el partido para registrar acciones'}>
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado} onClick={() => abrirAccion('TARJETA_AMARILLA', partido.equipo_visitante_id)}>
                            <YellowCardIcon sx={{ color: '#facc15', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={!iniciado ? 'Inicia el partido para registrar acciones' : sinCambiosDisponibles(partido.equipo_visitante_id) ? `Sin cambios disponibles: ya usó ${maxCambios} de ${maxCambios}` : `Registrar cambio (${maxCambios - cambiosDe(partido.equipo_visitante_id)} de ${maxCambios} disponibles)`}>
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado || sinCambiosDisponibles(partido.equipo_visitante_id)} onClick={() => abrirAccion('CAMBIO', partido.equipo_visitante_id)}>
                            <SwapIcon sx={{ color: '#60a5fa', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Anular último gol de este equipo">
                        <span>
                          <IconButton size="small" sx={accIconSx} disabled={!iniciado} onClick={() => anularGol(partido.equipo_visitante_id)}>
                            <UndoIcon sx={{ color: '#f87171', fontSize: 19 }} />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Box>
                  )}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 1, justifyContent: { xs: 'center', sm: 'flex-end' }, flexWrap: 'wrap' }}>
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.4, borderRadius: 1, bgcolor: 'rgba(255,255,255,0.08)', color: '#cbd5e1', fontSize: 11, fontWeight: 700 }}>
                      <EmojiPeopleIcon sx={{ fontSize: 13 }} /> DT: {tecnicoDe(partido.equipo_visitante_id) || 'Sin registrar'}
                    </Box>
                    <Typography component="span" sx={{ fontSize: 10.5, color: '#94a3b8', display: { xs: 'none', sm: 'block' } }}>
                      Las tarjetas al DT se registran desde el botón de tarjeta, junto a los jugadores.
                    </Typography>
                  </Box>
                </Box>
              </Box>

              {editable ? (
                <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.5, bgcolor: '#0f172a', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'flex-end' }}>
                  <Button variant="contained" color="error" startIcon={<CheckIcon />}
                    disabled={finalizarMut.isPending}
                    sx={{ height: { xs: 44, sm: 36 }, flex: { xs: 1, sm: '0 0 auto' } }}
                    onClick={abrirFinalizar}>
                    {finalizarMut.isPending ? <CircularProgress size={18} color="inherit" /> : 'Finalizar partido'}
                  </Button>
                </Box>
              ) : (
                <Box sx={{ px: { xs: 2, sm: 3 }, py: 1.5, bgcolor: '#0f172a', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <Typography variant="body2" color="#9ca3af">Este partido ya fue jugado. Solo lectura.</Typography>
                </Box>
              )}
            </Box>
          </Card>

          {/* Pestañas móviles: en pantallas angostas se muestra una sección a la vez */}
          {isTablet && (
            <Tabs value={mobileTab} onChange={(_, v) => setMobileTab(v)} variant="fullWidth"
              sx={{
                bgcolor: 'background.paper', borderRadius: 2, minHeight: 48,
                border: '1px solid', borderColor: 'divider', boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                '& .MuiTab-root': { minHeight: 46, minWidth: 0, textTransform: 'none', fontWeight: 700, fontSize: 12.5 },
              }}>
              <Tab value="equipos" icon={<GroupsIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Equipos" />
              <Tab value="resumen" icon={<HistoryToggleOffIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Resumen" />
              <Tab value="cambios" icon={<PublishedWithChangesIcon sx={{ fontSize: 18 }} />} iconPosition="start" label="Cambios" />
            </Tabs>
          )}

          <Box sx={{ display: { xs: mobileTab === 'equipos' ? 'block' : 'none', md: 'block' } }}>
            <Typography variant="h6" fontWeight={700} mb={1}>Jugadores que juegan</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
              {editable ? 'Elige el jugador y el número con el que juega; se va agregando a la lista.' : 'Alineación registrada del partido.'}
            </Typography>
            {/* Igual que el marcador: en móvil se ve la plantilla de un equipo por vez */}
            <ToggleButtonGroup fullWidth size="small" exclusive value={equipoTab}
              onChange={(_, v) => { if (v) setEquipoTab(v) }}
              sx={{ display: { xs: 'flex', sm: 'none' }, bgcolor: 'action.hover', borderRadius: 2, p: 0.5, mb: 1.5 }}>
              <ToggleButton value="local"
                sx={{ color: 'text.secondary', border: 0, py: 1.25, px: 1, textTransform: 'none', fontWeight: 800, fontSize: 12, minWidth: 0, '&.Mui-selected': { bgcolor: '#dc2626', color: '#fff', '&:hover': { bgcolor: '#b91c1c' } } }}>
                <Box component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                  {eqName(partido.equipo_local_id)}
                </Box>
              </ToggleButton>
              <ToggleButton value="visitante"
                sx={{ color: 'text.secondary', border: 0, py: 1.25, px: 1, textTransform: 'none', fontWeight: 800, fontSize: 12, minWidth: 0, '&.Mui-selected': { bgcolor: '#2563eb', color: '#fff', '&:hover': { bgcolor: '#1d4ed8' } } }}>
                <Box component="span" sx={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                  {eqName(partido.equipo_visitante_id)}
                </Box>
              </ToggleButton>
            </ToggleButtonGroup>
            <Grid container spacing={2}>
              {[{ nombre: eqName(partido.equipo_local_id), plantel: plantelLocal, q: jugadoresLocalQ, id: partido.equipo_local_id },
              { nombre: eqName(partido.equipo_visitante_id), plantel: plantelVisit, q: jugadoresVisitQ, id: partido.equipo_visitante_id }].map((eq) => {
                const lado = Number(eq.id) === Number(partido.equipo_local_id) ? 'local' : 'visitante'
                const alEquipo = eq.plantel.filter((j) => alineacionMap[j.id])
                const disponibles = eq.plantel.filter((j) => j.activo && !alineacionMap[j.id])
                const titulares = alEquipo.filter((j) => alineacionMap[j.id].titular).length
                const suplentes = alEquipo.length - titulares
                // Lista ordenada: primero titulares, luego suplentes; por número de camiseta dentro de cada grupo
                const alOrdenada = [...alEquipo].sort((a, b) =>
                  (alineacionMap[b.id].titular ? 1 : 0) - (alineacionMap[a.id].titular ? 1 : 0) ||
                  ((numCamiseta(a, alineacionMap[a.id]) ?? 999) - (numCamiseta(b, alineacionMap[b.id]) ?? 999)) ||
                  String(a.nombre).localeCompare(String(b.nombre)))
                const numeroOcupado = (jugadorId, numero) => {
                  if (numero === '' || numero == null) return false
                  return alEquipo.filter((o) => o.id !== jugadorId)
                    .some((o) => numCamiseta(o, alineacionMap[o.id]) === Number(numero))
                }
                const hasAmarilla = (jugadorId) => amarillasDe(jugadorId) > 0
                const hasRoja = (jugadorId) => rojaDe(jugadorId)
                const ROLES = { POR: 1, DEF: 2, MED: 3, DEL: 4, OTROS: 5 }
                const rolDe = (j) => {
                  const al = alineacionMap[j.id]
                  const r = al?.posicion_tactica || (j.posicion === 'ARQUERO' ? 'POR'
                    : j.posicion === 'DEFENSOR' ? 'DEF'
                      : j.posicion === 'MEDIOCAMPISTA' ? 'MED'
                        : j.posicion === 'DELANTERO' ? 'DEL' : 'OTROS')
                  return (r === 'POR' || r === 'DEF' || r === 'MED' || r === 'DEL' || r === 'OTROS') ? r : 'OTROS'
                }
                // Si ningún titular tiene posición real, se reparte 4-3-3 como base.
                const titularesEq = alEquipo.filter((j) => alineacionMap[j.id].titular)
                const rolBaseMap = {}
                if (titularesEq.length > 0 && titularesEq.every((j) => rolDe(j) === 'OTROS')) {
                  titularesEq.forEach((j, i) => { rolBaseMap[j.id] = FORMACION_DEFECTO[i] || 'OTROS' })
                }
                const rolBaseDe = (j) => rolBaseMap[j.id] || rolDe(j)
                const layoutDe = () => {
                  const ov = ordenLocal[eq.id] || {}
                  const grupos = { POR: [], DEF: [], MED: [], DEL: [], OTROS: [] }
                  titularesEq.forEach((j) => {
                    const over = ov[j.id]
                    grupos[over ? over.rol : rolBaseDe(j)].push(j)
                  })
                  Object.keys(grupos).forEach((k) => {
                    grupos[k].sort((a, b) =>
                      (ov[a.id]?.ord ?? (alineacionMap[a.id].posicion_orden ?? 999)) -
                      (ov[b.id]?.ord ?? (alineacionMap[b.id].posicion_orden ?? 999)))
                  })
                  return grupos
                }
                const moverJugador = (jugadorId, rolDestino, antesDe) => {
                  if (!editable || !jugadorId) return
                  if (antesDe === jugadorId) return
                  const ov = { ...(ordenLocal[eq.id] || {}) }
                  const filas = {}
                  titularesEq.forEach((j) => {
                    const r = ov[j.id]?.rol || rolBaseDe(j)
                    filas[r] = filas[r] || []
                    filas[r].push(j.id)
                  })
                  const origen = ov[jugadorId]?.rol || rolBaseDe(alEquipo.find((j) => j.id === jugadorId))
                  filas[origen] = (filas[origen] || []).filter((id) => id !== jugadorId)
                  const dest = filas[rolDestino] || []
                  const idx = antesDe ? dest.indexOf(antesDe) : -1
                  if (idx >= 0) dest.splice(idx, 0, jugadorId)
                  else dest.push(jugadorId)
                  filas[rolDestino] = dest
                  const nuevo = {}
                  Object.keys(filas).forEach((r) => filas[r].forEach((id, ord) => { nuevo[id] = { rol: r, ord } }))
                  setOrdenLocal({ ...ordenLocal, [eq.id]: nuevo })
                  const items = Object.keys(filas).reduce((acc, r) => acc.concat(filas[r]), [])
                    .map((id) => ({ jugador_id: id, posicion: nuevo[id].rol, orden: nuevo[id].ord }))
                  ordenMut.mutate({ equipoId: eq.id, items })
                }
                const arrastrable = editable && alEquipo.some((j) => alineacionMap[j.id].titular)
                // --- tap-to-swap ---
                const movActivo = movSel && String(movSel.eqId) === String(eq.id) ? movSel.jugadorId : null
                const tocarFicha = (jugadorId, rol) => {
                  if (arrastroRef.current) { arrastroRef.current = false; return }
                  if (!editable) return
                  if (movActivo != null && movActivo !== jugadorId) {
                    moverJugador(movActivo, rol, jugadorId)
                    setMovSel(null)
                  } else {
                    setMovSel(movActivo === jugadorId ? null : { eqId: eq.id, jugadorId })
                  }
                }
                const tocarFila = (rol) => {
                  if (arrastroRef.current) { arrastroRef.current = false; return }
                  if (!editable || movActivo == null) return
                  moverJugador(movActivo, rol, null)
                  setMovSel(null)
                }
                // Los 4-3-3 por defecto se disparan cuando NINGÚN titular tiene posición real,
                // así que limpiar posicion_tactica es "volver al automático".
                const restablecerAutomatico = () => {
                  const items = titularesEq.map((j, i) => ({ jugador_id: j.id, posicion: 'OTROS', orden: i }))
                  if (!items.length) return
                  setOrdenLocal({ ...ordenLocal, [eq.id]: {} })
                  ordenMut.mutate({ equipoId: eq.id, items })
                  setMovSel(null)
                  toast.show('Formación restablecida al reparto automático', 'success')
                }
                const form = formEquipo[eq.id] || { jugador_id: '', numero: '' }
                const setForm = (f) => setFormEquipo({ ...formEquipo, [eq.id]: f })
                const selJugador = eq.plantel.find((x) => String(x.id) === String(form.jugador_id)) || null
                return (
                  <Grid item xs={12} sm={6} key={eq.id} sx={{ display: { xs: equipoTab === lado ? 'block' : 'none', sm: 'block' } }}>
                    <Card elevation={0} variant="outlined" sx={{ height: '100%' }}>
                      <CardContent sx={{ pt: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                          <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: Number(eq.id) === partido.equipo_local_id ? '#dc2626' : '#2563eb' }} />
                          <Typography variant="subtitle1" fontWeight={700}>{eq.nombre} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: 12 }}>· Plantel</Box></Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                          {alEquipo.length} jugando · {titulares} titular(es) · {suplentes} suplente(s)
                        </Typography>
                        <Box sx={{ mt: 1 }}>
                          <ToggleButtonGroup size="small" exclusive
                            value={vistaEquipo[eq.id] || 'lista'}
                            sx={{ '& .MuiToggleButton-root': { minHeight: { xs: 44, sm: 32 }, px: 1.5 } }}
                            onChange={(_, v) => { if (v) setVistaEquipo({ ...vistaEquipo, [eq.id]: v }) }}>
                            <ToggleButton value="lista"><Box sx={{ fontSize: 11, fontWeight: 700 }}>Lista</Box></ToggleButton>
                            <ToggleButton value="cancha"><Box sx={{ fontSize: 11, fontWeight: 700 }}>Formación</Box></ToggleButton>
                          </ToggleButtonGroup>
                        </Box>
                        {eq.q.isLoading || loadingAlineacion ? (
                          <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}><CircularProgress size={24} /></Box>
                        ) : (
                          <>
                            {editable && (
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, mb: 1, flexWrap: 'wrap' }}>
                                {(() => {
                                  const previo = partidoPrevioDe(eq.id)
                                  const restantes = Math.max(0, MAX_TITULARES - titulares)
                                  const quedanDisponibles = disponibles.length
                                  return (
                                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', width: '100%' }}>
                                      <Button size="small" variant="outlined" startIcon={<HistoryToggleOffIcon />}
                                        disabled={bulkMut.isPending || !previo || !quedanDisponibles}
                                        onClick={() => copiarPrevio(eq.id)}
                                        sx={{ minHeight: 40 }}>
                                        Copiar lista de la J{previo ? previo.jornada : '—'}
                                      </Button>
                                      <Button size="small" variant="outlined" startIcon={<PersonAddIcon />}
                                        disabled={bulkMut.isPending || !restantes || !quedanDisponibles}
                                        onClick={() => cargarPlantel(eq.id)}
                                        sx={{ minHeight: 40 }}>
                                        Cargar {restantes || ''} titular{restantes === 1 ? '' : 'es'}
                                      </Button>
                                    </Box>
                                  )
                                })()}
                                <Autocomplete
                                  size="small"
                                  sx={{ minWidth: { xs: 160, sm: 220 }, flex: 1 }}
                                  options={disponibles}
                                  value={selJugador}
                                  isOptionEqualToValue={(o, v) => o?.id === v?.id}
                                  getOptionLabel={(o) => (o ? `${textoNumero(o.numero_camiseta)} ${o.nombre}` : '')}
                                  filterOptions={(opts, state) => {
                                    const q = sinAcentos(state.inputValue)
                                    if (!q) return opts
                                    const nq = q.replace(/[^0-9]/g, '')
                                    return opts.filter((o) => {
                                      const num = String(o.numero_camiseta ?? '')
                                      if (nq && num && (num === nq || num.endsWith(nq))) return true
                                      if (sinAcentos(o.nombre).includes(q)) return true
                                      return sinAcentos(POSICION_LABEL[o.posicion] || o.posicion).includes(q)
                                    })
                                  }}
                                  onChange={(_, j) => {
                                    setForm({
                                      jugador_id: j ? String(j.id) : '',
                                      numero: j && j.numero_camiseta != null ? String(j.numero_camiseta) : '',
                                    })
                                  }}
                                  noOptionsText={disponibles.length === 0 ? 'No quedan jugadores por agregar' : 'Sin coincidencias'}
                                  renderInput={(params) => (
                                    <TextField
                                      {...params}
                                      label="Agregar jugador"
                                      placeholder="Buscar por nombre, N° o posición"
                                      InputProps={{
                                        ...params.InputProps,
                                        startAdornment: (
                                          <>
                                            <InputAdornment position="start">
                                              <SearchIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
                                            </InputAdornment>
                                            {params.InputProps.startAdornment}
                                          </>
                                        ),
                                      }}
                                    />
                                  )}
                                  renderOption={(props, o) => (
                                    <Box component="li" {...props} key={o.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                                      <Box sx={{
                                        width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: 11, fontWeight: 800,
                                        bgcolor: o.activo ? 'primary.main' : 'grey.400', color: '#fff',
                                      }}>
                                        {o.numero_camiseta ?? '–'}
                                      </Box>
                                      <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography variant="body2" fontWeight={600} noWrap>{o.nombre}</Typography>
                                        <Typography variant="caption" color="text.secondary" noWrap>
                                          {POSICION_LABEL[o.posicion] || 'Sin posición'}
                                          {o.activo ? '' : ' · INACTIVO'}
                                        </Typography>
                                      </Box>
                                    </Box>
                                  )}
                                />
                                <TextField label="N°" type="number" size="small"
                                  inputProps={{ min: 0, max: 999 }}
                                  value={form.numero}
                                  onChange={(e) => {
                                    const v = e.target.value.trim()
                                    if (/^\d*$/.test(v)) setForm({ ...form, numero: v })
                                  }}
                                  sx={{ width: 76 }} />
                                <Button size="medium" variant="contained" color="success" startIcon={<PersonAddIcon sx={{ fontSize: 17 }} />}
                                  sx={{ minHeight: { xs: 44, sm: 36 }, flex: { xs: '1 1 100%', sm: '0 0 auto' } }}
                                  disabled={!form.jugador_id || alinearMut.isPending}
                                  onClick={() => {
                                    const jugador = eq.plantel.find((x) => String(x.id) === form.jugador_id)
                                    if (!jugador) return
                                    if (!jugador.activo) {
                                      toast.show(`${jugador.nombre} está inactivo y no puede ser convocado`, 'error')
                                      return
                                    }
                                    const nRaw = form.numero.trim()
                                    if (nRaw !== '') {
                                      const nVal = Number(nRaw)
                                      if (!Number.isInteger(nVal) || nVal < 0 || nVal > 999) {
                                        toast.show('El número de camiseta debe ser un entero entre 0 y 999', 'error')
                                        return
                                      }
                                      if (numeroOcupado(null, nRaw)) {
                                        toast.show(`El número ${nRaw} ya está siendo usado en este equipo`, 'error')
                                        return
                                      }
                                    }
                                    const n = nRaw === '' ? null : Number(nRaw)
                                    // Con 11 titulares completos, el resto se registra automáticamente como suplente.
                                    const esTitular = titulares < MAX_TITULARES
                                    const body = { jugadorId: jugador.id, titular: esTitular }
                                    if (n !== null) body.numeroCamiseta = n
                                    alinearMut.mutate(body, {
                                      onSuccess: () => {
                                        setForm({ jugador_id: '', numero: '' })
                                        qc.invalidateQueries(['jugadores', eq.id])
                                      },
                                    })
                                  }}>
                                  Agregar
                                </Button>
                              </Box>
                            )}
                            {alEquipo.length === 0 ? (
                              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Aún no hay jugadores seleccionados.</Typography>
                            ) : vistaEquipo[eq.id] === 'cancha' ? (
                              (() => {
                                const colorRol = { POR: '#f39c12', DEF: '#4aa3ff', MED: '#2ecc71', DEL: '#ff5b5b', OTROS: '#90a4ae' }
                                const grupos = layoutDe()
                                const dropFila = (rol) => (e) => {
                                  e.preventDefault()
                                  e.stopPropagation()
                                  moverJugador(Number(e.dataTransfer.getData('text/plain')), rol, null)
                                  arrastroRef.current = true
                                  setHoverKey('')
                                }
                                const Token = ({ j, rol }) => {
                                  const al = alineacionMap[j.id]
                                  const key = `${eq.id}-${rol}-t${j.id}`
                                  const activo = hoverKey === key
                                  const elegido = movActivo === j.id
                                  const amarilla = hasAmarilla(j.id)
                                  const roja = hasRoja(j.id)
                                  return (
                                    <Box
                                      draggable={editable}
                                      onClick={() => tocarFicha(j.id, rol)}
                                      onDragStart={(e) => {
                                        dragJugador.current = { eqId: eq.id, jugadorId: j.id, rol }
                                        e.dataTransfer.setData('text/plain', String(j.id))
                                        e.dataTransfer.effectAllowed = 'move'
                                      }}
                                      onDragEnd={() => setHoverKey('')}
                                      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setHoverKey(key) }}
                                      onDrop={(e) => {
                                        e.preventDefault()
                                        e.stopPropagation()
                                        const arrastrado = Number(e.dataTransfer.getData('text/plain'))
                                        if (arrastrado !== j.id) moverJugador(arrastrado, rol, j.id)
                                        // el click de fin de drag no debe interpretarse como un toque
                                        arrastroRef.current = true
                                        setHoverKey('')
                                      }}
                                      sx={{
                                        display: 'flex', flexDirection: 'column', alignItems: 'center', mx: { xs: 0.35, sm: 0.75 }, my: 0.5, minWidth: { xs: 48, sm: 58 },
                                        cursor: editable ? 'grab' : 'default',
                                        '.MuiBox': { pointerEvents: 'none' },
                                        ...(activo ? { boxShadow: '0 0 0 3px rgba(255,255,255,0.9)', borderRadius: 2 } : {}),
                                        ...(elegido ? { boxShadow: '0 0 0 3px #ffd54f', borderRadius: 2, transform: 'scale(1.06)' } : {}),
                                      }}
                                    >
                                      <Box sx={{ position: 'relative', lineHeight: 0 }}>
                                        <Tooltip title={`${j.nombre} · camiseta ${numCamiseta(j, al)} · ${POSICION_LABEL[j.posicion] || 'Sin posición'}${roja ? ' · Expulsado' : amarilla ? ' · Amonestado' : ''}`}>
                                          <Box sx={{ width: 42, height: 42, borderRadius: '50%', bgcolor: colorRol[rol], color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14, border: '2px solid #fff', boxShadow: '0 1px 4px rgba(0,0,0,0.35)', opacity: roja ? 0.55 : 1 }}>
                                            {numCamiseta(j, al)}
                                          </Box>
                                        </Tooltip>
                                        {(amarilla || roja) && (
                                          <Box sx={{ position: 'absolute', bottom: -4, right: -4, lineHeight: 0, bgcolor: '#fff', borderRadius: '3px', p: '1px', boxShadow: '0 1px 3px rgba(0,0,0,0.35)' }}>
                                            {roja
                                              ? <RedCardIcon sx={{ fontSize: 13, color: '#dc2626' }} />
                                              : <YellowCardIcon sx={{ fontSize: 13, color: '#eab308' }} />}
                                          </Box>
                                        )}
                                      </Box>
                                      <Box sx={{ fontSize: 10, fontWeight: 600, color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.7)', maxWidth: { xs: 60, sm: 76 }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', mt: 0.25 }}>
                                        {j.nombre}
                                      </Box>
                                    </Box>
                                  )
                                }
                                const renderFila = (rol, etiqueta) => {
                                  const jugadores = grupos[rol]
                                  if (jugadores.length === 0) return null
                                  const filaActiva = hoverKey === `${eq.id}-${rol}-fila`
                                  return (
                                    <Box
                                      onClick={() => tocarFila(rol)}
                                      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setHoverKey(`${eq.id}-${rol}-fila`) }}
                                      onDrop={dropFila(rol)}
                                      sx={{
                                        display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', minHeight: 60,
                                        borderRadius: 1, py: 0.25, cursor: editable && movActivo != null ? 'copy' : 'default',
                                        ...(filaActiva || (editable && movActivo != null)
                                          ? { outline: '2px dashed rgba(255,213,79,0.9)' } : {}),
                                      }}
                                    >
                                      <Typography variant="caption" sx={{ width: { xs: 24, sm: 34 }, color: 'rgba(255,255,255,0.85)', fontWeight: 700 }}>{etiqueta}</Typography>
                                      {jugadores.map((j) => <Token key={j.id} j={j} rol={rol} />)}
                                    </Box>
                                  )
                                }
                                return (
                                  <Box>
                                    {arrastrable && (
                                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mt: 0.5, mb: 0.5 }}>
                                        <Typography variant="caption" color={movActivo != null ? 'warning.main' : 'text.secondary'} sx={{ flex: 1, minWidth: 160, fontWeight: movActivo != null ? 700 : 400 }}>
                                          {movActivo != null
                                            ? `Elegido: ${titularesEq.find((j) => j.id === movActivo)?.nombre}. Tocá otra ficha o una línea para moverlo.`
                                            : 'Tocá un jugador y después la línea de destino (o arrastralo en escritorio).'}
                                        </Typography>
                                        {movActivo != null && (
                                          <Button size="small" onClick={() => setMovSel(null)} sx={{ minHeight: 32 }}>Cancelar</Button>
                                        )}
                                        <Button size="small" startIcon={<ReplayIcon />} onClick={restablecerAutomatico} sx={{ minHeight: 32 }}>
                                          Automática
                                        </Button>
                                      </Box>
                                    )}
                                    <Box sx={{
                                      mt: 1, background: 'linear-gradient(160deg,#1b5e20,#2c6e31 55%,#3a8f44)', borderRadius: 2,
                                      p: 1.5, position: 'relative', overflow: 'hidden',
                                    }}>
                                      <Box sx={{ position: 'absolute', top: '50%', left: 10, right: 10, borderTop: '2px dashed rgba(255,255,255,0.35)' }} />
                                      <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: { xs: 300, sm: 260 }, pt: 1 }}>
                                        {renderFila('OTROS', '⚑')}
                                        {renderFila('DEL', 'DEL')}
                                        {renderFila('MED', 'MED')}
                                        {renderFila('DEF', 'DEF')}
                                        {renderFila('POR', 'POR')}
                                      </Box>
                                    </Box>
                                    {suplentes > 0 && (
                                      <Box sx={{ mt: 1.5 }}>
                                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>Banca</Typography>
                                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                                          {alEquipo.filter((j) => !alineacionMap[j.id].titular).map((j) => (
                                            <Tooltip key={j.id} title={`${j.nombre} · ${j.posicion ? (POSICION_LABEL[j.posicion] || j.posicion) : 'Sin posición'}`}>
                                              <Chip label={`#${numCamiseta(j, alineacionMap[j.id])} ${j.nombre}`} size="small" variant="outlined" />
                                            </Tooltip>
                                          ))}
                                        </Box>
                                      </Box>
                                    )}
                                  </Box>
                                )
                              })()
                            ) : (
                              <List dense sx={{ mt: 0.5 }}>
                                {alOrdenada.map((j, i) => {
                                  const al = alineacionMap[j.id]
                                  const amarilla = hasAmarilla(j.id)
                                  const roja = hasRoja(j.id)
                                  return (
                                    <Box key={j.id}>
                                      {i > 0 && <Divider component="li" />}
                                      {/* Fila en flujo normal: el nombre cede espacio con ellipsis y los
                                          controles nunca se superponen (antes iban en secondaryAction,
                                          que se posiciona encima del texto en pantallas angostas). */}
                                      <ListItem disablePadding sx={{ minWidth: 0 }}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%', minWidth: 0, py: 0.4, flexWrap: 'wrap' }}>
                                          <Chip label={textoNumero(numCamiseta(j, al))} size="small" variant="filled"
                                            color={al.titular ? 'primary' : 'info'}
                                            sx={{ minWidth: 42, flexShrink: 0, fontWeight: 700, fontSize: 11 }} />
                                          <ListItemText
                                            primary={j.nombre}
                                            secondary={al.titular ? 'Titular' : 'Suplente'}
                                            primaryTypographyProps={{ variant: 'body2', fontWeight: 600, noWrap: true }}
                                            secondaryTypographyProps={{ variant: 'caption', color: al.titular ? 'primary.main' : 'info.main', noWrap: true }}
                                            sx={{ my: 0.5, minWidth: 0, flex: 1, overflow: 'hidden' }} />
                                          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.25, sm: 0.75 }, flexShrink: 0, flexBasis: { xs: '100%', sm: 'auto' }, justifyContent: { xs: 'flex-end', sm: 'flex-start' }, '& .MuiIconButton-sizeSmall': { width: { xs: 44, sm: 34 }, height: { xs: 44, sm: 34 } } }}>
                                            <Tooltip title={amarilla ? 'Tiene tarjeta amarilla en este partido' : 'Sin tarjeta amarilla'}>
                                              <YellowCardIcon sx={{ color: amarilla ? 'warning.main' : 'grey.300', fontSize: 18, mx: 0.25 }} />
                                            </Tooltip>
                                            <Tooltip title={roja ? 'Expulsado (roja) en este partido' : 'Sin tarjeta roja'}>
                                              <RedCardIcon sx={{ color: roja ? 'error.main' : 'grey.300', fontSize: 18, mx: 0.25 }} />
                                            </Tooltip>
                                            {editable && (
                                              <>
                                                <ToggleButtonGroup size="small" exclusive
                                                  value={al.titular ? 'T' : 'S'}
                                                  onChange={(_, v) => {
                                                    if (v === null) return
                                                    if (v === 'T' && !al.titular && titulares >= MAX_TITULARES) {
                                                      toast.show(`No pueden haber más de ${MAX_TITULARES} titulares`, 'error')
                                                      return
                                                    }
                                                    alinearMut.mutate({ jugadorId: j.id, titular: v === 'T' })
                                                  }}>
                                                  <ToggleButton value="T" disabled={salieronDelPartido.has(j.id)}
                                                    sx={{ px: { xs: 1.5, sm: 1.2 }, py: { xs: 1, sm: 0 } }}>
                                                    <Tooltip title={salieronDelPartido.has(j.id) ? 'Ya salió: no puede reingresar' : 'Titular'}>
                                                      <Box sx={{ fontSize: 11, fontWeight: 700 }}>T</Box>
                                                    </Tooltip>
                                                  </ToggleButton>
                                                  <ToggleButton value="S" sx={{ px: { xs: 1.5, sm: 1.2 }, py: { xs: 1, sm: 0 } }}>
                                                    <Tooltip title="Suplente"><Box sx={{ fontSize: 11, fontWeight: 700 }}>S</Box></Tooltip>
                                                  </ToggleButton>
                                                </ToggleButtonGroup>
                                                <Tooltip title="Quitar de la lista">
                                                  <IconButton size="small" color="error"
                                                    onClick={() => { if (window.confirm(`¿Quitar a ${j.nombre} de la lista?`)) desalinearMut.mutate(j.id) }}>
                                                    <DeleteIcon fontSize="small" />
                                                  </IconButton>
                                                </Tooltip>
                                              </>
                                            )}
                                          </Box>
                                        </Box>
                                      </ListItem>
                                    </Box>
                                  )
                                })}
                              </List>
                            )}
                          </>
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                )
              })}
            </Grid>
          </Box>

          <Grid container spacing={3}>
            <Grid item xs={12} lg={7} sx={{ display: { xs: mobileTab === 'resumen' ? 'block' : 'none', md: 'block' } }}>
              <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid rgba(0,0,0,0.08)', height: '100%' }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <HistoryToggleOffIcon sx={{ color: 'primary.main' }} />
                      <Typography variant="h6" fontWeight={700}>Resumen del partido</Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.06em', display: { xs: 'none', sm: 'block' } }}>Cronología minuto a minuto</Typography>
                  </Box>
                  {loadingEventos ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>
                  ) : !eventos || eventos.length === 0 ? (
                    <Alert severity="info">No hay acciones registradas en este partido.</Alert>
                  ) : (
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      {lineaEventos.map(({ ev, score }) => {
                        const estilo = ESTILO_EVENTO[ev.tipo] || ESTILO_EVENTO.GOL
                        const sala = ev.jugador_sale_id ? nombreDe(ev.jugador_sale_id, ev.equipo_id) : null
                        const entra = ev.jugador_id ? nombreDe(ev.jugador_id, ev.equipo_id) : null
                        const esGol = ev.tipo === 'GOL' || ev.tipo === 'AUTOGOL'
                        const primary = ev.tipo === 'CAMBIO'
                          ? `${sala || '?'} ↔ ${entra || '?'}`
                          : (ev.tipo_sancionado === 'TECNICO'
                            ? `${ev.nombre_sancionado || 'DT'} (técnico)`
                            : (ev.jugador_id ? entra : 'Sin jugador asociado'))
                        return (
                          <Box key={ev.id} sx={{
                            display: 'flex', alignItems: 'center', gap: 1, py: 0.6, px: 0.75,
                            borderBottom: '1px solid', borderColor: 'divider', minWidth: 0,
                            '&:last-of-type': { borderBottom: 'none' },
                            '&:hover': { bgcolor: 'action.hover' },
                          }}>
                            <Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: estilo.bg, border: `1px solid ${estilo.border}`, color: estilo.color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              {estilo.icon}
                            </Box>
                            <Typography sx={{ width: 32, flexShrink: 0, textAlign: 'right', fontFamily: 'JetBrains Mono, Menlo, monospace', fontWeight: 800, fontSize: 11, color: estilo.color }}>
                              {ev.minuto}'
                            </Typography>
                            <Typography variant="body2" sx={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {primary}
                            </Typography>
                            {esGol && (
                              <Chip label={`${score.l} - ${score.v}`} size="small"
                                sx={{ height: 18, fontSize: 10, fontWeight: 800, bgcolor: estilo.border, color: estilo.color, flexShrink: 0 }} />
                            )}
                            <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0, display: { xs: 'none', sm: 'block' }, whiteSpace: 'nowrap' }}>
                              {TIPO_LABEL[ev.tipo] || ev.tipo} · {eqName(ev.equipo_id)}
                            </Typography>
                            {editable && (
                              <IconButton edge="end" size="small" color="error" sx={{ p: 0.25, flexShrink: 0 }}
                                onClick={() => { if (window.confirm('¿Eliminar esta acción?')) borrarEventoMut.mutate(ev.id) }}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            )}
                          </Box>
                        )
                      })}
                    </Box>
                  )}
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} lg={5} sx={{ display: { xs: mobileTab === 'cambios' ? 'block' : 'none', md: 'block' } }}>
              <Card elevation={0} sx={{ borderRadius: 3, border: '1px solid rgba(0,0,0,0.08)', height: '100%' }}>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <PublishedWithChangesIcon sx={{ color: 'primary.main' }} />
                      <Typography variant="h6" fontWeight={700}>Cambios y ventanas</Typography>
                    </Box>
                    <Chip label={`Máx. ${maxCambios} cambios / ${maxVentanas} ventanas`} size="small" sx={{ bgcolor: 'rgba(29,78,216,0.10)', color: 'primary.main', fontWeight: 800, fontSize: 10, height: 22 }} />
                  </Box>
                  {loadingEventos ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}><CircularProgress /></Box>
                  ) : (
                    <>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                        Hasta {maxCambios} cambio(s) por equipo, repartidos en {maxVentanas} ventana(s).
                        Los cambios registrados en el mismo minuto comparten ventana.
                      </Typography>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 1.5 }}>
                        {[partido.equipo_local_id, partido.equipo_visitante_id].map((eqId) => {
                          const n = cambiosDe(eqId)
                          const usadas = ventanasDe(eqId).length
                          const topeAlcanzado = n >= maxCambios
                          return (
                            <Box key={eqId}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                                <Box component="span" sx={{ fontWeight: 700, color: 'text.primary', display: 'flex', alignItems: 'center', gap: 0.6, minWidth: 0 }}>
                                  <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: Number(eqId) === partido.equipo_local_id ? '#dc2626' : '#2563eb' }} />
                                  <Typography variant="body2" fontWeight={700} noWrap>{eqName(eqId)}</Typography>
                                </Box>
                                <Typography variant="caption" sx={{ fontWeight: 800, color: topeAlcanzado ? 'error.main' : 'primary.main', fontFamily: 'JetBrains Mono, Menlo, monospace', fontSize: 11, whiteSpace: 'nowrap' }}>
                                  {n} de {maxCambios} cambio(s) · {usadas} de {maxVentanas} ventana(s)
                                </Typography>
                              </Box>
                              <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${maxVentanas}, 1fr)`, gap: 0.75, mt: 0.5 }}>
                                {Array.from({ length: maxVentanas }).map((_, i) => (
                                  <Box key={i} sx={{ height: 5, borderRadius: 1, bgcolor: i < Math.min(usadas, maxVentanas) ? (topeAlcanzado ? 'error.main' : 'primary.main') : 'divider' }} />
                                ))}
                              </Box>
                            </Box>
                          )
                        })}
                      </Box>
                      {(!eventos || eventos.filter((e) => e.tipo === 'CAMBIO').length === 0) ? (
                        <Alert severity="info">No hay cambios registrados aún.</Alert>
                      ) : (
                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                          {eventos
                            .filter((e) => e.tipo === 'CAMBIO')
                            .sort((a, b) => a.minuto - b.minuto || (a.id || 0) - (b.id || 0))
                            .map((ev) => {
                              const sala = ev.jugador_sale_id ? nombreDe(ev.jugador_sale_id, ev.equipo_id) : '?'
                              const entra = ev.jugador_id ? nombreDe(ev.jugador_id, ev.equipo_id) : '?'
                              return (
                                <Box key={ev.id} sx={{
                                  display: 'flex', alignItems: 'center', gap: 1, py: 0.6, px: 0.75,
                                  borderBottom: '1px solid', borderColor: 'divider', minWidth: 0,
                                  '&:last-of-type': { borderBottom: 'none' },
                                  '&:hover': { bgcolor: 'action.hover' },
                                }}>
                                  <SwapIcon sx={{ fontSize: 16, color: ESTILO_EVENTO.CAMBIO.color, flexShrink: 0 }} />
                                  <Typography sx={{ width: 32, flexShrink: 0, textAlign: 'right', fontFamily: 'JetBrains Mono, Menlo, monospace', fontWeight: 800, fontSize: 11, color: ESTILO_EVENTO.CAMBIO.color }}>
                                    {ev.minuto}'
                                  </Typography>
                                  <Typography variant="body2" sx={{ flex: 1, minWidth: 0, fontSize: 12.5, whiteSpace: 'normal', wordBreak: 'break-word', lineHeight: 1.35 }}>
                                    <Box component="span" sx={{ fontWeight: 700, color: '#b91c1c' }}>{sala || '?'}</Box>
                                    <Box component="span" sx={{ color: 'text.secondary', mx: 0.5 }}>→</Box>
                                    <Box component="span" sx={{ fontWeight: 700, color: '#15803d' }}>{entra || '?'}</Box>
                                  </Typography>
                                  <Typography variant="caption" color="text.secondary" noWrap sx={{ flexShrink: 0, display: { xs: 'none', sm: 'block' } }}>{eqName(ev.equipo_id)}</Typography>
                                  {editable && (
                                    <IconButton edge="end" size="small" color="error" sx={{ p: 0.25, flexShrink: 0 }}
                                      onClick={() => { if (window.confirm('¿Eliminar este cambio?')) borrarEventoMut.mutate(ev.id) }}>
                                      <DeleteIcon fontSize="small" />
                                    </IconButton>
                                  )}
                                </Box>
                              )
                            })}
                        </Box>
                      )}
                      {partido && (
                        <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'rgba(0,104,70,0.06)', border: '1px solid', borderColor: 'rgba(0,104,70,0.20)', display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                          <VerifiedUserIcon sx={{ color: '#006846', fontSize: 20, flexShrink: 0 }} />
                          <Box sx={{ fontSize: 12 }}>
                            <Box component="span" sx={{ fontWeight: 800, color: 'text.primary', display: 'block' }}>Certificación federativa en tiempo real</Box>
                            <Box component="span" sx={{ color: 'text.secondary', fontWeight: 600 }}>Sincronizado con el Tribunal de Penas. Token criptográfico:{' '}
                              <Box component="span" sx={{ fontFamily: 'JetBrains Mono, Menlo, monospace', color: 'primary.main', fontWeight: 700 }}>
                                #{`TRN-${new Date().getFullYear()}-${String(partido.id).padStart(4, '0')}`}
                              </Box>
                            </Box>
                          </Box>
                        </Box>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      )}

      <Dialog open={!!accion} onClose={() => setAccion(null)} fullWidth maxWidth="sm" fullScreen={isMobile}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <span>Registrar {accion ? TIPO_ACCION[accion]?.label : ''}</span>
            <TextField
              label="Min" size="small" type="number"
              inputProps={{ min: 0, max: 130, style: { textAlign: 'center' } }}
              sx={{ width: 78, flex: '0 0 auto', '& input': { fontWeight: 800 } }}
              value={accForm.minuto}
              onChange={(e) => setAccForm((f) => ({ ...f, minuto: e.target.value, minuto_editado: true }))}
            />
          </Box>
          <IconButton onClick={() => setAccion(null)} size="small" aria-label="Cerrar" sx={{ width: 44, height: 44 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {accion === 'CAMBIO' ? (
            <>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center', mb: 1.5 }}>
                <Chip size="small" variant="outlined"
                  color={sinCambiosDisponibles(accForm.equipo_id) ? 'error' : 'default'}
                  label={`${Math.max(0, maxCambios - cambiosDe(accForm.equipo_id))} de ${maxCambios} cambios disponibles`} />
                <Chip size="small" variant="outlined"
                  color={ventanasDe(accForm.equipo_id).length >= maxVentanas ? 'warning' : 'default'}
                  label={`${ventanasDe(accForm.equipo_id).length} de ${maxVentanas} ventanas usadas`} />
              </Box>
              {!sinCambiosDisponibles(accForm.equipo_id) && ventanasDe(accForm.equipo_id).length >= maxVentanas && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  Ventanas agotadas: este cambio debe registrarse en un minuto ya usado
                  ({[...ventanasDe(accForm.equipo_id)].sort((a, b) => a - b).map((m) => `${m}'`).join(', ')}).
                </Alert>
              )}
              <Stepper activeStep={cambioPaso - 1} alternativeLabel sx={{ mb: 2 }}>
                <Step><StepLabel>Sale</StepLabel></Step>
                <Step><StepLabel>Entra</StepLabel></Step>
              </Stepper>
              {cambioPaso === 1 ? (
                <>
                  <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', fontWeight: 700, color: 'error.main', textTransform: 'uppercase', letterSpacing: 1, mb: 1 }}>
                    Quién sale de la cancha
                  </Typography>
                  {enCanchaDe(accForm.equipo_id).length === 0 ? (
                    <Alert severity="warning">
                      No hay titulares disponibles para sacar. Si el equipo quedó con menos de 11 por una expulsión, convocá a un jugador desde la lista de planteles.
                    </Alert>
                  ) : (
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 1, p: 0.5 }}>
                      {enCanchaDe(accForm.equipo_id).map((j) => (
                        <JugadorBtn key={j.id} num={numCamiseta(j, alineacionMap[j.id])} nombre={j.nombre}
                          base={PALETA_CAMBIO.sale.base} sel={PALETA_CAMBIO.sale.sel}
                          seleccionado={String(accForm.jugador_sale_id) === String(j.id)}
                          onClick={() => {
                            if (String(accForm.jugador_id) === String(j.id)) {
                              toast.show('Ese jugador ya está elegido como entrante.', 'info')
                              return
                            }
                            setAccForm((f) => ({ ...f, jugador_sale_id: f.jugador_sale_id === String(j.id) ? '' : String(j.id) }))
                            setCambioPaso(2)
                          }} />
                      ))}
                    </Box>
                  )}
                </>
              ) : (
                <>
                  <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', fontWeight: 700, color: 'success.main', textTransform: 'uppercase', letterSpacing: 1, mb: 1 }}>
                    Quién entra
                  </Typography>
                  {alBancoDe(accForm.equipo_id).length === 0 ? (
                    <Alert severity="warning">
                      No hay jugadores disponibles para entrar. Si el equipo quedó con menos de 11 por una expulsión, convocá a alguien desde la lista de planteles.
                    </Alert>
                  ) : (
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 1, p: 0.5 }}>
                      {alBancoDe(accForm.equipo_id).map((j) => (
                        <JugadorBtn key={j.id} num={numCamiseta(j, alineacionMap[j.id])} nombre={j.nombre}
                          base={PALETA_CAMBIO.entra.base} sel={PALETA_CAMBIO.entra.sel}
                          seleccionado={String(accForm.jugador_id) === String(j.id)}
                          onClick={() => setAccForm((f) => ({
                            ...f,
                            jugador_id: f.jugador_id === String(j.id) ? '' : String(j.id),
                          }))} />
                      ))}
                    </Box>
                  )}
                  {convocadosDe(accForm.equipo_id).some((j) => expulsados.has(j.id)) && (
                    <Alert severity="error" sx={{ mt: 2 }}>
                      Expulsados: {convocadosDe(accForm.equipo_id).filter((j) => expulsados.has(j.id)).map((j) => j.nombre).join(', ')} — no pueden participar en cambios.
                    </Alert>
                  )}
                  {convocadosDe(accForm.equipo_id).some((j) => salieronDelPartido.has(j.id)) && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                      Ya salieron y no pueden reingresar: {convocadosDe(accForm.equipo_id).filter((j) => salieronDelPartido.has(j.id)).map((j) => j.nombre).join(', ')}.
                    </Alert>
                  )}
                </>
              )}
            </>
          ) : (
            <>
              {(accion === 'GOL' || accion === 'AUTOGOL') && (
                <ToggleButtonGroup size="small" exclusive sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}
                  value={accion}
                  onChange={(e, val) => val && setAccion(val)}>
                  <ToggleButton value="GOL">Gol</ToggleButton>
                  <ToggleButton value="AUTOGOL">Autogol</ToggleButton>
                </ToggleButtonGroup>
              )}
              {(accion === 'TARJETA_AMARILLA' || accion === 'TARJETA_ROJA') && (
                <ToggleButtonGroup size="small" exclusive sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}
                  value={accion}
                  onChange={(e, val) => val && setAccion(val)}>
                  <ToggleButton value="TARJETA_AMARILLA"><YellowCardIcon sx={{ fontSize: 16, mr: 0.5 }} />Amarilla</ToggleButton>
                  <ToggleButton value="TARJETA_ROJA"><RedCardIcon sx={{ fontSize: 16, mr: 0.5 }} />Roja</ToggleButton>
                </ToggleButtonGroup>
              )}
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', mb: 1.5 }}>
                Tocá el círculo del jugador para registrar la acción al instante
                {(accion === 'TARJETA_AMARILLA' || accion === 'TARJETA_ROJA') && ', o el del DT para sancionar al técnico'}.
                {accion !== 'CAMBIO' && ' — el panel queda abierto para encadenar más acciones.'}.
              </Typography>
              {(accion === 'TARJETA_AMARILLA' || accion === 'TARJETA_ROJA') && !nombreTecnicoDe(accForm.equipo_id) && (
                <TextField
                  label="Nombre del técnico a sancionar" size="small" fullWidth margin="dense" required
                  placeholder="Apellido y nombre del DT"
                  helperText="El equipo no tiene DT cargado en su ficha. Se usa en el acta oficial."
                  value={accForm.nombre_sancionado}
                  onChange={(e) => setAccForm({ ...accForm, nombre_sancionado: e.target.value })}
                />
              )}
              {(() => {
                // Goles/autogoles: solo jugadores EN CANCHA (titulares activos, sin expulsar).
                // Tarjetas: titulares y suplentes habilitados + el DT (que no es jugador).
                const esGol = accion === 'GOL' || accion === 'AUTOGOL'
                const esTarjeta = accion === 'TARJETA_AMARILLA' || accion === 'TARJETA_ROJA'
                const equipoId = accForm.equipo_id
                const convocados = convocadosDe(equipoId)
                const titulares = esGol
                  ? enCanchaDe(equipoId)
                  : convocados.filter((j) => alineacionMap[j.id]?.titular && !expulsados.has(j.id))
                const suplentes = esGol
                  ? []
                  : convocados.filter((j) => !alineacionMap[j.id]?.titular && !expulsados.has(j.id))
                const nombreDt = esTarjeta ? (nombreTecnicoDe(equipoId) || 'DT del equipo') : null
                if (titulares.length === 0 && suplentes.length === 0 && !nombreDt) {
                  return (
                    <Alert severity={esGol ? 'info' : 'warning'} sx={{ mt: 1 }}>
                      {esGol ? 'No hay jugadores en cancha para registrar el gol (verifica cambios y expulsiones).' : 'No hay jugadores habilitados para recibir tarjeta.'}
                    </Alert>
                  )
                }
                const pal = COLORES_ACCION[accion] || COLORES_ACCION.GOL
                const fila = (j) => (
                  <JugadorBtn key={j.id} num={numCamiseta(j, alineacionMap[j.id])} nombre={j.nombre}
                    base={pal.base} sel={pal.sel} seleccionado={false}
                    onClick={() => registrarRapido(j.id)} />
                )
                const encabezado = (texto, color) => (
                  <Typography variant="caption" sx={{
                    gridColumn: '1 / -1', fontWeight: 800, textTransform: 'uppercase',
                    letterSpacing: '0.08em', color, display: 'flex', alignItems: 'center', gap: 1,
                  }}>
                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color }} />
                    {texto}
                    <Divider sx={{ flex: 1 }} />
                  </Typography>
                )
                return (
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))', gap: 0.5, justifyContent: 'center' }}>
                    {convocados.length === 0 && (
                      <Alert severity="warning" sx={{ gridColumn: '1 / -1', mb: 1 }}>
                        Este equipo no tiene jugadores convocados en la alineación.
                      </Alert>
                    )}
                    {titulares.length > 0 && encabezado('Titulares', 'primary.main')}
                    {titulares.map(fila)}
                    {suplentes.length > 0 && encabezado('Suplentes', 'text.secondary')}
                    {suplentes.map(fila)}
                    {nombreDt && encabezado('Cuerpo técnico', 'warning.main')}
                    {nombreDt && (
                      <JugadorBtn num="DT" nombre={nombreDt}
                        base={pal.base} sel={pal.sel} seleccionado={false}
                        onClick={() => registrarTecnico(equipoId, accion)} />
                    )}
                  </Box>
                )
              })()}
              {(accion === 'GOL' || accion === 'AUTOGOL') && (
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
                  <Button size="small" color="error" startIcon={<DeleteIcon />} onClick={anularGolModal}>
                    Anular último gol
                  </Button>
                </Box>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, pb: 2, gap: 1 }}>
          {accion === 'CAMBIO' && (
            <>
              {cambioPaso === 2 ? (
                <Button fullWidth={isMobile} onClick={() => setCambioPaso(1)} sx={{ minHeight: 44 }}>
                  Volver
                </Button>
              ) : (
                <Button fullWidth={isMobile} onClick={() => setAccion(null)} sx={{ minHeight: 44 }}>
                  Cancelar
                </Button>
              )}
              <Button
                fullWidth={isMobile}
                variant="contained"
                startIcon={<CheckIcon />}
                sx={{ minHeight: 44 }}
                disabled={cambioPaso !== 2 || !accForm.jugador_id || !accForm.jugador_sale_id || eventoMut.isPending}
                onClick={confirmarCambio}>
                {eventoMut.isPending ? <CircularProgress size={18} color="inherit" /> : 'Confirmar cambio'}
              </Button>
            </>
          )}
          {accion !== 'CAMBIO' && (
            <Button fullWidth={isMobile} onClick={() => setAccion(null)} sx={{ minHeight: 44 }}>
              Listo
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Finalizar */}
      <Dialog open={finalizarOpen} onClose={() => setFinalizarOpen(false)} fullWidth maxWidth="xs">
        {partido && (
          <>
            <DialogContent sx={{ pt: 3, textAlign: 'center' }}>
              <Box sx={{ width: 52, height: 52, borderRadius: '50%', bgcolor: 'primary.main', color: 'primary.contrastText', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 1.5, boxShadow: '0 2px 6px rgba(29,78,216,0.4)' }}>
                <VerifiedIcon sx={{ fontSize: 28 }} />
              </Box>
              <Typography variant="h6" fontWeight={800}>¿Finalizar el partido?</Typography>
              {(() => {
                const empatado = marcadorMostrado.local === marcadorMostrado.visitante
                const ganaLocal = empatado
                  ? penaltyLocal != null && penaltyVisitante != null && penaltyLocal > penaltyVisitante
                  : marcadorMostrado.local > marcadorMostrado.visitante
                const ganaVisitante = empatado
                  ? penaltyLocal != null && penaltyVisitante != null && penaltyVisitante > penaltyLocal
                  : marcadorMostrado.visitante > marcadorMostrado.local
                const ganador = ganaLocal ? eqName(partido.equipo_local_id) : ganaVisitante ? eqName(partido.equipo_visitante_id) : null
                return (
                  <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
                    Se emitirá el Acta Oficial Federativa definitiva con el resultado final{' '}
                    <Box component="span" sx={{ fontWeight: 800, color: 'text.primary', fontFamily: 'JetBrains Mono, Menlo, monospace' }}>{marcadorMostrado.local} - {marcadorMostrado.visitante}</Box>{' '}
                    {ganador ? <>a favor de <Box component="span" sx={{ fontWeight: 800, color: 'text.primary' }}>{ganador}</Box>.</> : 'empate. '}
                    Esta acción cerrará la planilla.
                  </Typography>
                )
              })()}
              {(puedeTiempoExtra || puedePenales) && (
                <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.25)', textAlign: 'left' }}>
                  <Typography variant="caption" sx={{ fontWeight: 800, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Desempate · fase final
                  </Typography>
                  {puedeTiempoExtra && (
                    <FormControlLabel
                      sx={{ display: 'flex', mt: 0.5 }}
                      control={<Switch size="small" checked={!!desempateForm.tiempo_extra}
                        onChange={(e) => setDesempateForm({ ...desempateForm, tiempo_extra: e.target.checked })} />}
                      label={<Typography variant="body2" sx={{ fontSize: 13 }}>Jugó tiempo extra</Typography>}
                    />
                  )}
                  {puedePenales && (
                    <>
                      <Box sx={{ display: 'flex', gap: 1.5, mt: 0.5 }}>
                        <TextField label="Penales local" type="number" size="small" fullWidth
                          value={desempateForm.penales_local}
                          onChange={(e) => setDesempateForm({ ...desempateForm, penales_local: e.target.value })} />
                        <TextField label="Penales visitante" type="number" size="small" fullWidth
                          value={desempateForm.penales_visitante}
                          onChange={(e) => setDesempateForm({ ...desempateForm, penales_visitante: e.target.value })} />
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                        Si el partido empató, los penales son obligatorios y definen al ganador.
                      </Typography>
                    </>
                  )}
                </Box>
              )}
              <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, bgcolor: 'rgba(29,78,216,0.05)', border: '1px solid', borderColor: 'rgba(59,130,246,0.30)', textAlign: 'left', fontSize: 12 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: 'text.primary', mb: 0.5 }}>
                  <Box component="span">Token arbitral:</Box>
                  <Box component="span" sx={{ fontFamily: 'JetBrains Mono, Menlo, monospace', color: 'primary.main', fontWeight: 800 }}>
                    #{`TRN-${new Date().getFullYear()}-${String(partido.id).padStart(4, '0')}`}
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', color: 'text.secondary' }}>
                  <Box component="span">Árbitro principal:</Box>
                  <Box component="span" fontWeight={700}>{partido.arbitro_nombre || 'Por designar (AFA)'}</Box>
                </Box>
              </Box>
            </DialogContent>
            <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2, justifyContent: 'space-between' }}>
              <Button onClick={() => setFinalizarOpen(false)} disabled={finalizarMut.isPending} sx={{ minHeight: 44 }}>Volver</Button>
              <Button variant="contained" startIcon={<VerifiedIcon />} disabled={finalizarMut.isPending} sx={{ minHeight: 44 }}
                onClick={() => {
                  if ([penaltyLocal, penaltyVisitante].some((v) => v !== null && !Number.isFinite(v))) {
                    toast.show('Revisá los valores de penales', 'error')
                    return
                  }
                  if (puedePenales && marcadorMostrado.local === marcadorMostrado.visitante
                      && (penaltyLocal === null || penaltyVisitante === null)) {
                    toast.show('Cargá los penales para definir al ganador', 'error')
                    return
                  }
                  if (penaltyLocal !== null && penaltyVisitante !== null && penaltyLocal === penaltyVisitante) {
                    toast.show('Los penales no pueden empatar: definí un ganador', 'error')
                    return
                  }
                  finalizarMut.mutate({
                    id: partido.id,
                    body: {
                      goles_local: marcadorMostrado.local,
                      goles_visitante: marcadorMostrado.visitante,
                      tiempo_extra: puedeTiempoExtra ? !!desempateForm.tiempo_extra : false,
                      penales_local: penaltyLocal,
                      penales_visitante: penaltyVisitante,
                    },
                  }, {
                    onSettled: () => setFinalizarOpen(false),
                  })
                }}>
                {finalizarMut.isPending ? <CircularProgress size={18} color="inherit" /> : 'Firmar y finalizar'}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog open={actaOpen} onClose={() => setActaOpen(false)} maxWidth="sm" fullWidth fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
          <TuneIcon sx={{ fontSize: 20, color: 'primary.main' }} />
          Datos del acta de partido
          <Box sx={{ flex: 1 }} />
          <IconButton onClick={() => setActaOpen(false)} size="small" aria-label="Cerrar" sx={{ width: 44, height: 44 }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ pt: 2 }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Árbitros designados y observaciones que figurarán en el acta oficial. Se guardan de forma permanente.
          </Typography>
          <TextField label="Árbitro principal" fullWidth margin="dense" placeholder="Nombre del árbitro"
            value={actaForm.arbitro_nombre} onChange={(e) => setActaForm({ ...actaForm, arbitro_nombre: e.target.value })} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
            <TextField label="Asistente 1" fullWidth margin="dense"
              value={actaForm.arbitro_asistente1} onChange={(e) => setActaForm({ ...actaForm, arbitro_asistente1: e.target.value })} />
            <TextField label="Asistente 2" fullWidth margin="dense"
              value={actaForm.arbitro_asistente2} onChange={(e) => setActaForm({ ...actaForm, arbitro_asistente2: e.target.value })} />
          </Box>
          <TextField label="Observaciones / incidencias" fullWidth margin="dense" multiline minRows={3}
            placeholder="Incidencias del público, instalaciones, equipo arbitral, jugadores, técnicos…"
            value={actaForm.observaciones} onChange={(e) => setActaForm({ ...actaForm, observaciones: e.target.value })} />
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
          <Button onClick={() => setActaOpen(false)} disabled={actaMut.isPending} sx={{ minHeight: 44, flex: { xs: 1, sm: '0 0 auto' } }}>Cancelar</Button>
          <Button variant="contained" startIcon={<VerifiedIcon />} disabled={actaMut.isPending} sx={{ minHeight: 44, flex: { xs: 1, sm: '0 0 auto' } }}
            onClick={() => actaMut.mutate({ id: partido.id, body: { ...actaForm } })}>
            {actaMut.isPending ? <CircularProgress size={18} color="inherit" /> : 'Guardar datos'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
