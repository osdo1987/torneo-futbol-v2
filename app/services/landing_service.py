from app.extensions import db
from app.models.organizador import Organizador
from app.models.landing import OrganizadorLanding
from app.models.torneo import Torneo
from app.models.partido import Partido
from app.models.partido_alineacion import PartidoAlineacion
from app.models.partido_en_vivo import PartidoEnVivo
from app.models.equipo import Equipo
from app.models.jugador import Jugador

# Orden de visualización de las líneas en la formación (estilo TV)
POSICION_ORDEN = {'POR': 0, 'DEF': 1, 'MED': 2, 'DEL': 3, 'OTROS': 4}

# Campos editables de la landing (mapeo directo atributo -> columna)
LANDING_FIELDS = {
    'hero_title', 'hero_subtitle', 'banner_url',
    'about_title', 'about_text', 'about_image_url',
    'features_title', 'features',
    'gallery_title', 'gallery_images',
    'contact_email', 'contact_phone', 'address',
    'social_facebook', 'social_instagram', 'social_whatsapp',
    'social_twitter', 'social_youtube',
    'show_login_in_hero', 'show_about', 'show_features',
    'show_gallery', 'show_contact', 'show_footer_social',
    'show_registration', 'footer_text',
}

# Campos de identidad del organizador que se exponen en la landing
ORG_PUBLIC_FIELDS = [
    'id', 'slug', 'name', 'description', 'whatsapp', 'address',
    'primary_color', 'logo_url', 'welcome_message',
]


class LandingService:

    @staticmethod
    def _org_dict(org):
        return {f: getattr(org, f, None) for f in ORG_PUBLIC_FIELDS}

    @staticmethod
    def _landing_dict(landing=None):
        return {
            'hero_title': landing.hero_title if landing else None,
            'hero_subtitle': landing.hero_subtitle if landing else None,
            'banner_url': landing.banner_url if landing else None,
            'about_title': landing.about_title if landing else 'Sobre nosotros',
            'about_text': landing.about_text if landing else None,
            'about_image_url': landing.about_image_url if landing else None,
            'features_title': landing.features_title if landing else 'Nuestros servicios',
            'features': landing.features if landing else [],
            'gallery_title': landing.gallery_title if landing else 'Galería',
            'gallery_images': landing.gallery_images if landing else [],
            'contact_email': landing.contact_email if landing else None,
            'contact_phone': landing.contact_phone if landing else None,
            'address': landing.address if landing else None,
            'social_facebook': landing.social_facebook if landing else None,
            'social_instagram': landing.social_instagram if landing else None,
            'social_whatsapp': landing.social_whatsapp if landing else None,
            'social_twitter': landing.social_twitter if landing else None,
            'social_youtube': landing.social_youtube if landing else None,
            'show_login_in_hero': landing.show_login_in_hero if landing else True,
            'show_about': landing.show_about if landing else True,
            'show_features': landing.show_features if landing else True,
            'show_gallery': landing.show_gallery if landing else True,
            'show_contact': landing.show_contact if landing else True,
            'show_footer_social': landing.show_footer_social if landing else True,
            'show_registration': landing.show_registration if landing else False,
            'footer_text': landing.footer_text if landing else None,
        }

    @staticmethod
    def get_public_by_slug(slug):
        """Datos públicos de la landing de un organizador por su slug."""
        org = Organizador.query.filter_by(slug=slug).first()
        if not org:
            return None
        landing = OrganizadorLanding.query.filter_by(organizador_id=org.id).first()
        torneos = [
            {'id': t.id, 'nombre': t.nombre, 'estado': t.estado}
            for t in Torneo.query.filter_by(organizador_id=org.id).order_by(Torneo.created_at.desc()).all()
        ]
        return {
            'organizador': LandingService._org_dict(org),
            'landing': LandingService._landing_dict(landing),
            'torneos': torneos,
        }

    @staticmethod
    def get_payload(org):
        """Payload para el editor (organizador + landing)."""
        landing = OrganizadorLanding.query.filter_by(organizador_id=org.id).first()
        return {
            'organizador': LandingService._org_dict(org),
            'landing': LandingService._landing_dict(landing),
            'torneos': LandingService.get_public_by_slug(org.slug)['torneos'],
        }

    @staticmethod
    def get_by_organizador_id(org_id):
        return OrganizadorLanding.query.filter_by(organizador_id=org_id).first()

    @staticmethod
    def create_or_update(org_id, data):
        """Crea o actualiza la landing de un organizador (merge de campos)."""
        landing = OrganizadorLanding.query.filter_by(organizador_id=org_id).first()
        if not landing:
            landing = OrganizadorLanding(organizador_id=org_id)
            db.session.add(landing)

        for field in LANDING_FIELDS:
            if field in data:
                setattr(landing, field, data[field])

        db.session.commit()
        return landing

    @staticmethod
    def delete_landing(org_id):
        """Elimina la configuración de la landing de un organizador."""
        landing = OrganizadorLanding.query.filter_by(organizador_id=org_id).first()
        if not landing:
            return False
        db.session.delete(landing)
        db.session.commit()
        return True

    @staticmethod
    def campeon(torneo_id):
        """Campeón para la landing: ganador de la última final; si no hay, líder del torneo finalizado."""
        from app.models.fase import Fase
        from app.services.estadistica_service import EstadisticaService

        ganadores = ('LOCAL_GANO', 'VISITANTE_GANO', 'W_LOCAL', 'W_VISITANTE')
        fases = (Fase.query
                 .filter_by(torneo_id=torneo_id, tipo='ELIMINATORIA')
                 .order_by(Fase.orden.desc(), Fase.id.desc())
                 .all())
        for fase in fases:
            final = (Partido.query
                     .filter(Partido.fase_id == fase.id, Partido.resultado.in_(ganadores))
                     .order_by(Partido.jornada.desc(), Partido.id.desc())
                     .first())
            if not final:
                continue
            gana_local = final.resultado in ('LOCAL_GANO', 'W_LOCAL')
            campeon_id = final.equipo_local_id if gana_local else final.equipo_visitante_id
            rival_id = final.equipo_visitante_id if gana_local else final.equipo_local_id
            nombres = {e.id: e.nombre for e in Equipo.query.filter(Equipo.id.in_((campeon_id, rival_id))).all()}
            penales = None
            if final.penales_local is not None and final.penales_visitante is not None:
                penales = {
                    'local': final.penales_local,
                    'visitante': final.penales_visitante,
                    'ganador': final.penales_local if gana_local else final.penales_visitante,
                    'perdedor': final.penales_visitante if gana_local else final.penales_local,
                }
            return {
                'equipo_id': campeon_id,
                'equipo': nombres.get(campeon_id),
                'rival': nombres.get(rival_id),
                'fase': fase.nombre,
                'partido_id': final.id,
                'goles': {'local': final.goles_local, 'visitante': final.goles_visitante},
                'gana_local': gana_local,
                'tiempo_extra': bool(final.tiempo_extra),
                'penales': penales,
            }

        torneo = Torneo.query.get(torneo_id)
        if not torneo or torneo.estado != 'FINALIZADO':
            return None
        filas = EstadisticaService.tabla_posiciones(torneo_id)
        if not filas:
            return None
        return {
            'equipo_id': filas[0].get('equipo_id'),
            'equipo': filas[0].get('equipo'),
            'rival': None, 'fase': None, 'partido_id': None,
            'goles': None, 'gana_local': None, 'tiempo_extra': False, 'penales': None,
        }

    @staticmethod
    def public_partidos(torneo_id):
        """Fixture de un torneo agrupado por jornada, con nombres de equipos y estado en vivo."""
        partidos = (Partido.query
                    .filter_by(torneo_id=torneo_id)
                    .order_by(Partido.jornada, Partido.id)
                    .all())

        vivos = {
            v.partido_id: v
            for v in PartidoEnVivo.query.filter(PartidoEnVivo.iniciado.is_(True)).all()
        }
        equipos = {e.id: e.nombre for e in Equipo.query.filter_by(torneo_id=torneo_id).all()}
        por_jornada = {}
        for p in partidos:
            vivo = vivos.get(p.id)
            por_jornada.setdefault(p.jornada or 0, []).append({
                'id': p.id,
                'equipo_local_id': p.equipo_local_id,
                'equipo_visitante_id': p.equipo_visitante_id,
                'equipo_local': equipos.get(p.equipo_local_id, 'Equipo local'),
                'equipo_visitante': equipos.get(p.equipo_visitante_id, 'Equipo visitante'),
                'goles_local': p.goles_local,
                'goles_visitante': p.goles_visitante,
                'resultado': p.resultado,
                'tiempo_extra': p.tiempo_extra,
                'penales_local': p.penales_local,
                'penales_visitante': p.penales_visitante,
                'fecha_programada': p.fecha_programada.isoformat() if p.fecha_programada else None,
                'en_vivo': {
                    'seg': vivo.seg_actual(),
                    'running': vivo.running,
                    'iniciado': True,
                } if vivo else None,
            })
        return [{'jornada': j, 'partidos': por_jornada[j]} for j in sorted(por_jornada)]

    @staticmethod
    def en_vivo_partido(partido_id):
        """Estado en vivo público de un partido (default apagado)."""
        vivo = PartidoEnVivo.query.get(partido_id)
        if not vivo:
            return {'partido_id': partido_id, 'seg': 0, 'running': False, 'iniciado': False}
        return {'partido_id': vivo.partido_id, 'seg': vivo.seg_actual(), 'running': vivo.running, 'iniciado': vivo.iniciado}

    @staticmethod
    def alineaciones_partido(partido_id):
        """Alineaciones (formación + suplentes) y cambios de un partido, público y legible."""
        from app.models.evento_partido import EventoPartido

        partido = Partido.query.get(partido_id)
        if not partido:
            return None

        items = PartidoAlineacion.query.filter_by(partido_id=partido_id).all()
        ids = [i.jugador_id for i in items]

        cambio_evs = (EventoPartido.query
                      .filter_by(partido_id=partido_id, tipo='CAMBIO')
                      .order_by(EventoPartido.minuto).all())
        for ev in cambio_evs:
            if ev.jugador_id:
                ids.append(ev.jugador_id)
            if ev.jugador_sale_id:
                ids.append(ev.jugador_sale_id)

        jugadores = {j.id: j for j in Jugador.query.filter(Jugador.id.in_(ids)).all()}
        equipos = {
            e.id: e.nombre for e in Equipo.query.filter(
                Equipo.id.in_([partido.equipo_local_id, partido.equipo_visitante_id])
            ).all()
        }

        filas = {}
        for i in items:
            j = jugadores.get(i.jugador_id)
            if not j:
                continue
            filas.setdefault(i.equipo_id, []).append({
                'jugador_id': i.jugador_id,
                'nombre': j.nombre,
                'numero': i.numero_camiseta if i.numero_camiseta is not None else j.numero_camiseta,
                'titular': bool(i.titular),
                'posicion': i.posicion_tactica or 'OTROS',
                'orden': i.posicion_orden or 0,
            })

        def sort_key(item):
            return (
                0 if item['titular'] else 1,
                POSICION_ORDEN.get(item['posicion'], 4),
                item['orden'],
                item['numero'] or 0,
            )

        equipos_data = []
        for eid in (partido.equipo_local_id, partido.equipo_visitante_id):
            lista = sorted(filas.get(eid, []), key=sort_key)
            equipos_data.append({
                'equipo_id': eid,
                'nombre': equipos.get(eid),
                'jugadores': lista,
            })

        cambios = []
        for ev in cambio_evs:
            entra = jugadores.get(ev.jugador_id)
            sale = jugadores.get(ev.jugador_sale_id)
            cambios.append({
                'minuto': ev.minuto,
                'equipo': equipos.get(ev.equipo_id),
                'entra': entra.nombre if entra else None,
                'sale': sale.nombre if sale else None,
            })

        return {
            'partido_id': partido_id,
            'equipos': equipos_data,
            'cambios': cambios,
        }

    @staticmethod
    def acta_partido(partido_id):
        """ACTA oficial de un partido: datos generales, árbitros, goles, tarjetas
        (jugadores y técnicos), sustituciones, alineaciones y observaciones."""
        from app.models.evento_partido import EventoPartido
        from app.models.jugador import Jugador
        from app.models.equipo import Equipo

        partido = Partido.query.get(partido_id)
        if not partido:
            return None

        local_id = partido.equipo_local_id
        visitante_id = partido.equipo_visitante_id
        equipos = {e.id: e for e in Equipo.query.filter(Equipo.id.in_([local_id, visitante_id])).all()}

        eventos = (EventoPartido.query.filter_by(partido_id=partido_id)
                   .order_by(EventoPartido.minuto, EventoPartido.id).all())
        jug_ids = {e.jugador_id for e in eventos if e.jugador_id}
        jug_ids |= {e.jugador_sale_id for e in eventos if e.jugador_sale_id}
        jugadores = {j.id: j for j in Jugador.query.filter(Jugador.id.in_(jug_ids)).all()}

        goles, tarjetas, cambios = [], [], []
        local_equipo = equipos.get(local_id)
        visitante_equipo = equipos.get(visitante_id)
        nombre_equipo = {eq.id: eq.nombre for eq in equipos.values()}

        for ev in eventos:
            eq_nombre = nombre_equipo.get(ev.equipo_id)
            if ev.tipo in ('GOL', 'AUTOGOL'):
                j = jugadores.get(ev.jugador_id)
                goles.append({
                    'jugador_id': ev.jugador_id,
                    'jugador': j.nombre if j else None,
                    'dorsal': j.numero_camiseta if j else None,
                    'equipo': eq_nombre, 'equipo_id': ev.equipo_id,
                    'minuto': ev.minuto, 'tipo': ev.tipo, 'descripcion': ev.descripcion,
                })
            elif ev.tipo in ('TARJETA_AMARILLA', 'TARJETA_ROJA'):
                es_tecnico = ev.tipo_sancionado == 'TECNICO'
                j = jugadores.get(ev.jugador_id)
                tarjetas.append({
                    'jugador_id': None if es_tecnico else ev.jugador_id,
                    'sancionado': (ev.nombre_sancionado if es_tecnico
                                   else (j.nombre if j else None)),
                    'cargo': 'TÉCNICO' if es_tecnico else 'JUGADOR',
                    'dorsal': None if es_tecnico else (j.numero_camiseta if j else None),
                    'equipo': eq_nombre, 'equipo_id': ev.equipo_id,
                    'minuto': ev.minuto, 'tipo': ev.tipo, 'descripcion': ev.descripcion,
                })
            elif ev.tipo == 'CAMBIO':
                entra = jugadores.get(ev.jugador_id)
                sale = jugadores.get(ev.jugador_sale_id)
                cambios.append({
                    'equipo': eq_nombre, 'equipo_id': ev.equipo_id, 'minuto': ev.minuto,
                    'entra': entra.nombre if entra else None,
                    'sale': sale.nombre if sale else None,
                })

        year = partido.fecha_programada.year if partido.fecha_programada else None
        year = year or (partido.updated_at.year if partido.updated_at else None) or 2026

        return {
            'partido_id': partido_id,
            'token': f'ACTA-{year}-{partido_id:04d}',
            'torneo': partido.torneo.nombre if partido.torneo else None,
            'organizador': (partido.torneo.organizador.name
                            if partido.torneo and partido.torneo.organizador else None),
            'jornada': partido.jornada,
            'fecha_programada': partido.fecha_programada,
            'locacion': ({'nombre': partido.locacion.nombre, 'direccion': partido.locacion.direccion}
                         if partido.locacion else None),
            'arbitro': {
                'principal': partido.arbitro_nombre,
                'asistente1': partido.arbitro_asistente1,
                'asistente2': partido.arbitro_asistente2,
            },
            'equipos': [
                {'equipo_id': local_id, 'nombre': local_equipo.nombre if local_equipo else None,
                 'tecnico': local_equipo.tecnico_nombre if local_equipo else None,
                 'delegado_email': local_equipo.delegado_email if local_equipo else None},
                {'equipo_id': visitante_id, 'nombre': visitante_equipo.nombre if visitante_equipo else None,
                 'tecnico': visitante_equipo.tecnico_nombre if visitante_equipo else None,
                 'delegado_email': visitante_equipo.delegado_email if visitante_equipo else None},
            ],
            'marcador': {'local': partido.goles_local, 'visitante': partido.goles_visitante},
            'resultado': partido.resultado,
            'tiempo_extra': partido.tiempo_extra,
            'penales': {'local': partido.penales_local, 'visitante': partido.penales_visitante},
            'goles': goles,
            'tarjetas': tarjetas,
            'cambios': cambios,
            'observaciones': partido.observaciones,
            'emitido_at': partido.updated_at,
            'alineaciones': LandingService.alineaciones_partido(partido_id),
        }