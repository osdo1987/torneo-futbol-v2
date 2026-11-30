from datetime import datetime
from marshmallow import ValidationError
from app.extensions import db
from app.models.partido import Partido, RESULTADO_PARTIDO
from app.models.partido_alineacion import PartidoAlineacion
from app.models.partido_en_vivo import PartidoEnVivo, MAX_SEG
from app.models.torneo import Torneo
from app.models.evento_partido import EventoPartido
from app.models.jugador import Jugador
from app.models.equipo import Equipo
from app.models.locacion import Locacion
from app.schemas.partido_schema import PartidoSchema
from app.services.reglas import reglas_normalizadas


class PartidoService:
    @staticmethod
    def get_all(torneo_id=None, fase_id=None):
        q = Partido.query
        if torneo_id:
            q = q.filter_by(torneo_id=torneo_id)
        if fase_id:
            q = q.filter_by(fase_id=fase_id)
        return q.order_by(Partido.jornada, Partido.fecha_programada).all()

    @staticmethod
    def get_by_id(partido_id):
        return Partido.query.get(partido_id)

    @staticmethod
    def jugadores_que_salieron(partido_id):
        """IDs de jugadores que ya salieron de la cancha por un cambio en el partido.

        Regla IFAB: un jugador sustituido no puede reingresar. Si el cambio se
        elimina, el jugador deja de estar en este conjunto.
        """
        return {
            e.jugador_sale_id for e in EventoPartido.query.filter_by(
                partido_id=partido_id, tipo='CAMBIO').all()
            if e.jugador_sale_id
        }

    @staticmethod
    def create(data):
        try:
            partido = PartidoSchema().load(data)
            torneo = Torneo.query.get(partido.torneo_id)
            if not torneo:
                return None, 'Torneo no encontrado'
            if partido.equipo_local_id == partido.equipo_visitante_id:
                return None, 'El equipo local no puede ser igual al visitante'
            db.session.add(partido)
            db.session.commit()
            return partido, None
        except ValidationError as e:
            return None, e.messages
        except Exception as e:
            db.session.rollback()
            return None, str(e)

    @staticmethod
    def delete(partido):
        """Elimina un partido y sus datos asociados (alineación, eventos, en vivo).

        Las FK de `partido_alineaciones` y `eventos_partido` hacia `partidos` son
        NO ACTION, así que se limpian antes de borrar la fila principal.
        """
        PartidoAlineacion.query.filter_by(partido_id=partido.id).delete()
        EventoPartido.query.filter_by(partido_id=partido.id).delete()
        PartidoEnVivo.query.filter_by(partido_id=partido.id).delete()
        db.session.delete(partido)
        db.session.commit()
        return True

    @staticmethod
    def actualizar(partido, data):
        """Edita datos básicos de un partido aún no jugado (PENDIENTE/POSTERGADO).

        Permite cambiar equipos, jornada, fecha y/o sede. Si viene el campo
        `fecha_programada` como null (o vacío) se limpia la fecha programada.
        Si cambian los equipos se descartan alineaciones, eventos y marcador
        acumulados, ya que quedan asociados a los equipos anteriores.
        """
        if partido.resultado not in ('PENDIENTE', 'POSTERGADO'):
            return None, 'Solo se pueden modificar partidos pendientes o postergados'
        try:
            local_id = int(data.get('equipo_local_id', partido.equipo_local_id))
            visit_id = int(data.get('equipo_visitante_id', partido.equipo_visitante_id))
        except (TypeError, ValueError):
            return None, 'Equipos inválidos'
        if not local_id or not visit_id:
            return None, 'Los equipos son obligatorios'
        if local_id == visit_id:
            return None, 'El equipo local no puede ser igual al visitante'
        for eq_id in (local_id, visit_id):
            eq = Equipo.query.get(eq_id)
            if not eq or eq.torneo_id != partido.torneo_id:
                return None, 'Los equipos deben pertenecer al torneo del partido'
        try:
            jornada = int(data.get('jornada', partido.jornada) or 1)
        except (TypeError, ValueError):
            return None, 'Jornada inválida'
        if jornada < 1:
            return None, 'La jornada debe ser un número positivo'

        fecha = data.get('fecha_programada', partido.fecha_programada)
        if isinstance(fecha, str):
            if not fecha.strip():
                fecha = None
            else:
                try:
                    fecha = datetime.fromisoformat(fecha.replace('Z', '+00:00'))
                except ValueError:
                    return None, 'Formato de fecha inválido'

        locacion_id = data.get('locacion_id', partido.locacion_id)
        if locacion_id:
            locacion = Locacion.query.get(locacion_id)
            if not locacion:
                return None, 'Locación no encontrada'
            if locacion.organizador_id != partido.torneo.organizador_id:
                return None, 'La locación no pertenece al organizador del torneo'

        error = PartidoService._validar_conflictos(
            partido, local_id, visit_id, jornada, fecha, locacion_id)
        if error:
            return None, error

        if {local_id, visit_id} != {partido.equipo_local_id, partido.equipo_visitante_id}:
            PartidoAlineacion.query.filter_by(partido_id=partido.id).delete()
            EventoPartido.query.filter_by(partido_id=partido.id).delete()
            partido.goles_local = 0
            partido.goles_visitante = 0
            vivo = PartidoEnVivo.query.get(partido.id)
            if vivo:
                db.session.delete(vivo)

        partido.equipo_local_id = local_id
        partido.equipo_visitante_id = visit_id
        partido.jornada = jornada
        partido.fecha_programada = fecha
        partido.locacion_id = locacion_id or None
        if partido.resultado == 'POSTERGADO':
            partido.resultado = 'PENDIENTE'
        db.session.commit()
        return partido, None

    @staticmethod
    def _validar_conflictos(partido, local_id, visit_id, jornada, fecha, locacion_id):
        """Rechaza duplicados de jornada, cruces repetidos y doble reserva de sede."""
        ids = {local_id, visit_id}

        duplicado_jornada = Partido.query.filter(
            Partido.id != partido.id,
            Partido.torneo_id == partido.torneo_id,
            Partido.jornada == jornada,
            db.or_(
                Partido.equipo_local_id.in_(ids),
                Partido.equipo_visitante_id.in_(ids),
            ),
        ).first()
        if duplicado_jornada:
            return 'Conflicto de jornada: un equipo ya tiene partido en la jornada %d' % jornada

        if partido.fase_id is not None:
            fase_cond = Partido.fase_id == partido.fase_id
        else:
            fase_cond = Partido.fase_id.is_(None)
        cruce = Partido.query.filter(
            Partido.id != partido.id,
            Partido.torneo_id == partido.torneo_id,
            Partido.equipo_local_id.in_(ids),
            Partido.equipo_visitante_id.in_(ids),
            Partido.equipo_local_id != Partido.equipo_visitante_id,
            fase_cond,
        )
        # En ida y vuelta cada cruce se juega dos veces (una por cada localía):
        # solo es duplicado si se repite en el mismo sentido (mismo local y visitante).
        if reglas_normalizadas(partido.torneo)['rondas'] == 2:
            cruce = cruce.filter(
                Partido.equipo_local_id == local_id,
                Partido.equipo_visitante_id == visit_id,
            )
        if cruce.first():
            return 'El enfrentamiento entre estos equipos ya existe en la fase actual'

        if fecha is not None and locacion_id:
            choque = Partido.query.filter(
                Partido.id != partido.id,
                Partido.torneo_id == partido.torneo_id,
                Partido.locacion_id == locacion_id,
                Partido.fecha_programada == fecha,
            ).first()
            if choque:
                return 'La sede ya está reservada para otro partido en esa fecha y hora'

        return None

    @staticmethod
    def schedule(partido, fecha_programada):
        if not fecha_programada:
            return None, 'La fecha es obligatoria'
        if partido.resultado not in ('PENDIENTE', 'POSTERGADO'):
            return None, 'No se puede reprogramar un partido finalizado'
        if isinstance(fecha_programada, str):
            try:
                fecha_programada = datetime.fromisoformat(fecha_programada.replace('Z', '+00:00'))
            except ValueError:
                return None, 'Formato de fecha inválido'
        partido.fecha_programada = fecha_programada
        if partido.resultado == 'POSTERGADO':
            partido.resultado = 'PENDIENTE'
        db.session.commit()
        return partido, None

    @staticmethod
    def aplazar(partido):
        if partido.resultado != 'PENDIENTE':
            return None, 'Solo se pueden aplazar partidos pendientes'
        partido.resultado = 'POSTERGADO'
        db.session.commit()
        return partido, None

    @staticmethod
    def registrar_resultado(partido, goles_local, goles_visitante,
                            tiempo_extra=False, penales_local=None, penales_visitante=None):
        if partido.resultado != 'PENDIENTE':
            return None, 'El resultado ya fue registrado'
        if goles_local < 0 or goles_visitante < 0:
            return None, 'Los goles no pueden ser negativos'

        fase = partido.fase
        es_eliminatoria = bool(fase and fase.tipo == 'ELIMINATORIA')
        # Si la fase no trae las columnas (objetos viejos/mocks), se asume eliminatoria.
        permite_et = bool(getattr(fase, 'permite_tiempo_extra', es_eliminatoria)) if fase else False
        permite_pen = bool(getattr(fase, 'permite_penales', es_eliminatoria)) if fase else False

        if tiempo_extra and not permite_et:
            return None, 'Esta fase no permite tiempo extra'
        if (penales_local is not None or penales_visitante is not None) and not permite_pen:
            return None, 'Esta fase no permite tiros penales'
        if penales_local is not None and penales_local < 0:
            return None, 'Los penales no pueden ser negativos'
        if penales_visitante is not None and penales_visitante < 0:
            return None, 'Los penales no pueden ser negativos'

        if goles_local > goles_visitante:
            resultado = 'LOCAL_GANO'
        elif goles_visitante > goles_local:
            resultado = 'VISITANTE_GANO'
        elif penales_local is not None and penales_visitante is not None:
            # En eliminatorias el desempate define al ganador; el marcador sigue empatado.
            if penales_local == penales_visitante:
                return None, 'Los penales no pueden empatar: definí un ganador'
            resultado = 'LOCAL_GANO' if penales_local > penales_visitante else 'VISITANTE_GANO'
        else:
            if es_eliminatoria and (tiempo_extra or permite_pen):
                return None, 'En fase final con empate debés cargar los penales'
            resultado = 'EMPATE'

        partido.goles_local = goles_local
        partido.goles_visitante = goles_visitante
        partido.tiempo_extra = bool(tiempo_extra)
        partido.penales_local = penales_local
        partido.penales_visitante = penales_visitante
        partido.resultado = resultado
        db.session.commit()
        return partido, None

    @staticmethod
    def actualizar_goles_realtime(partido, goles_local, goles_visitante):
        """Actualiza el marcador en tiempo real solo si sigue pendiente."""
        if partido.resultado != 'PENDIENTE':
            return None, 'Solo se puede actualizar el marcador de un partido pendiente'
        if goles_local < 0 or goles_visitante < 0:
            return None, 'Los goles no pueden ser negativos'
        partido.goles_local = goles_local
        partido.goles_visitante = goles_visitante
        db.session.commit()
        return partido, None

    @staticmethod
    def registrar_walkover(partido, bando):
        """W por inasistencia: gana el bando presente con marcador configurado."""
        if partido.resultado != 'PENDIENTE':
            return None, 'El resultado ya fue registrado'
        if bando not in ('LOCAL', 'VISITANTE'):
            return None, "bando debe ser 'LOCAL' o 'VISITANTE'"
        from app.services.reglas import reglas_normalizadas
        reglas = reglas_normalizadas(partido.torneo)
        gw = int(reglas.get('marcador_w') or 3)
        if bando == 'LOCAL':
            partido.goles_local, partido.goles_visitante = gw, 0
            partido.resultado = 'W_LOCAL'
        else:
            partido.goles_local, partido.goles_visitante = 0, gw
            partido.resultado = 'W_VISITANTE'
        db.session.commit()
        return partido, None

    @staticmethod
    def get_eventos(partido_id):
        return EventoPartido.query.filter_by(partido_id=partido_id).order_by(EventoPartido.minuto).all()

    @staticmethod
    def en_vivo_dict(partido_id):
        vivo = PartidoEnVivo.query.get(partido_id)
        if not vivo:
            return {'partido_id': partido_id, 'seg': 0, 'running': False, 'iniciado': False}
        return {'partido_id': vivo.partido_id, 'seg': vivo.seg_actual(), 'running': vivo.running, 'iniciado': vivo.iniciado}

    @staticmethod
    def guardar_en_vivo(partido, seg, running, iniciado):
        """Persiste el cronómetro del partido en vivo (solo si sigue pendiente).

        Reglas del cronómetro autoritativo:
        - Iniciar/reanudar (running True desde detenido): se fija `seg` como base
          y `updated_at` como ancla del segmento.
        - Corriendo (running True y ya corría): latido; no se toca base ni ancla.
        - Pausa: se congela el tiempo calculado por el servidor.
        - Reinicio (iniciado False): vuelve a 0.
        """
        if partido.resultado != 'PENDIENTE':
            return None, 'El partido ya no está pendiente'
        try:
            seg = max(0, min(MAX_SEG, int(seg)))
        except (TypeError, ValueError):
            return None, 'seg inválido'
        running = bool(running)
        iniciado = bool(iniciado)
        now = datetime.utcnow()
        vivo = PartidoEnVivo.query.get(partido.id)
        if not vivo:
            vivo = PartidoEnVivo(partido_id=partido.id, seg=seg, running=running, iniciado=iniciado, updated_at=now)
            db.session.add(vivo)
        else:
            if running and not vivo.running:
                # Iniciar / reanudar: base + ancla de inicio
                vivo.seg = seg
                vivo.running = True
                vivo.iniciado = True
                vivo.updated_at = now
            elif not running:
                if iniciado and vivo.running:
                    # Pausa: congela el tiempo calculado por el servidor
                    vivo.seg = vivo.seg_actual()
                else:
                    # Reinicio o partido ya pausado
                    vivo.seg = seg
                vivo.running = False
                vivo.iniciado = iniciado
                vivo.updated_at = now
            # running y ya corriendo: latido; se mantienen base y ancla intactas.
        db.session.commit()
        return vivo, None