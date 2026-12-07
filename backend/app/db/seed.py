import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.bus import Bus
from app.models.route import Route, RouteStop
from app.models.stop import Stop
from app.services.geo_utils import calculate_bearing, interpolate_coords

logger = logging.getLogger(__name__)

HYDERABAD_STOPS = [
    # Central Hyderabad
    {
        "name": "Secunderabad Station",
        "code": "SEC-01",
        "lat": 17.4344,
        "lng": 78.5013,
        "address": "Station Road, Secunderabad, Telangana 500003",
    },
    {
        "name": "Ameerpet",
        "code": "AMP-02",
        "lat": 17.4375,
        "lng": 78.4483,
        "address": "Ameerpet X Roads, NH 65, Hyderabad 500016",
    },
    {
        "name": "Panjagutta",
        "code": "PAN-09",
        "lat": 17.4259,
        "lng": 78.4508,
        "address": "Panjagutta Circle, Somajiguda, Hyderabad 500082",
    },
    {
        "name": "Lakdikapul",
        "code": "LAK-10",
        "lat": 17.4046,
        "lng": 78.4631,
        "address": "Lakdikapul Junction, Khairatabad, Hyderabad 500004",
    },
    {
        "name": "Nampally",
        "code": "NMP-11",
        "lat": 17.3920,
        "lng": 78.4673,
        "address": "Nampally Station Road, Abids, Hyderabad 500001",
    },
    {
        "name": "Begumpet",
        "code": "BEG-12",
        "lat": 17.4447,
        "lng": 78.4664,
        "address": "Sardar Patel Road, Begumpet, Hyderabad 500016",
    },
    {
        "name": "Koti",
        "code": "KOT-06",
        "lat": 17.3850,
        "lng": 78.4867,
        "address": "Koti Bus Terminal, Sultan Bazar, Hyderabad 500095",
    },
    # West & IT Corridor
    {
        "name": "Hitech City",
        "code": "HTC-03",
        "lat": 17.4435,
        "lng": 78.3772,
        "address": "Cyber Towers Junction, Hitech City, Hyderabad 500081",
    },
    {
        "name": "Gachibowli",
        "code": "GCB-04",
        "lat": 17.4401,
        "lng": 78.3489,
        "address": "Gachibowli Outer Ring Junction, Hyderabad 500032",
    },
    {
        "name": "Jubilee Hills Check Post",
        "code": "JBH-13",
        "lat": 17.4288,
        "lng": 78.4126,
        "address": "Road No. 36, Jubilee Hills, Hyderabad 500033",
    },
    {
        "name": "Banjara Hills",
        "code": "BNJ-14",
        "lat": 17.4126,
        "lng": 78.4397,
        "address": "Road No. 12, Banjara Hills, Hyderabad 500034",
    },
    {
        "name": "Madhapur",
        "code": "MDH-15",
        "lat": 17.4486,
        "lng": 78.3908,
        "address": "Image Hospital Road, Madhapur, Hyderabad 500081",
    },
    {
        "name": "Kondapur",
        "code": "KND-16",
        "lat": 17.4622,
        "lng": 78.3568,
        "address": "Kondapur X Roads, Botanical Garden Rd, Hyderabad 500084",
    },
    {
        "name": "Miyapur",
        "code": "MYP-17",
        "lat": 17.4968,
        "lng": 78.3614,
        "address": "Miyapur X Roads, Bollaram Rd, Hyderabad 500049",
    },
    # North Hyderabad
    {
        "name": "Kukatpally",
        "code": "KKP-08",
        "lat": 17.4849,
        "lng": 78.4138,
        "address": "KPHB Main Road, Kukatpally, Hyderabad 500072",
    },
    {
        "name": "Balanagar",
        "code": "BAL-18",
        "lat": 17.4728,
        "lng": 78.4494,
        "address": "Balanagar X Roads, NH 44, Hyderabad 500042",
    },
    {
        "name": "Alwal",
        "code": "ALW-19",
        "lat": 17.5014,
        "lng": 78.5056,
        "address": "Alwal Main Road, Secunderabad, Telangana 500010",
    },
    {
        "name": "ECIL X Roads",
        "code": "ECIL-20",
        "lat": 17.4698,
        "lng": 78.5602,
        "address": "ECIL Bus Terminal, Kapra, Hyderabad 500062",
    },
    # East Hyderabad
    {
        "name": "Uppal",
        "code": "UPL-21",
        "lat": 17.4058,
        "lng": 78.5591,
        "address": "Uppal Ring Road, NH 163, Hyderabad 500039",
    },
    {
        "name": "LB Nagar",
        "code": "LBN-22",
        "lat": 17.3457,
        "lng": 78.5522,
        "address": "LB Nagar Ring Road Junction, Hyderabad 500074",
    },
    {
        "name": "Dilsukhnagar",
        "code": "DIL-23",
        "lat": 17.3688,
        "lng": 78.5247,
        "address": "Dilsukhnagar Bus Depot, NH 65, Hyderabad 500060",
    },
    # South & Southwest Hyderabad
    {
        "name": "Mehdipatnam",
        "code": "MDP-05",
        "lat": 17.3958,
        "lng": 78.4312,
        "address": "PVNR Expressway Bus Bay, Mehdipatnam, Hyderabad 500028",
    },
    {
        "name": "Charminar",
        "code": "CHM-07",
        "lat": 17.3616,
        "lng": 78.4747,
        "address": "Charminar Bus Stand, Old City, Hyderabad 500002",
    },
    {
        "name": "Tolichowki",
        "code": "TOL-24",
        "lat": 17.3991,
        "lng": 78.4148,
        "address": "Tolichowki Flyover, Shaikpet, Hyderabad 500008",
    },
    {
        "name": "Rajendranagar",
        "code": "RJN-26",
        "lat": 17.3266,
        "lng": 78.4046,
        "address": "PVNR Expressway Pillar 210, Rajendranagar, Hyderabad 500030",
    },
    {
        "name": "Shamshabad (RGIA)",
        "code": "SHM-25",
        "lat": 17.2403,
        "lng": 78.4294,
        "address": "Rajiv Gandhi International Airport, Shamshabad, Hyderabad 500409",
    },
]

HYDERABAD_ROUTES = [
    {
        "number": "10H",
        "name": "Secunderabad – Hitech City Express",
        "color": "#6366F1",
        "stop_codes": ["SEC-01", "BEG-12", "AMP-02", "KKP-08", "HTC-03", "GCB-04"],
    },
    {
        "number": "49M",
        "name": "Secunderabad – Charminar – Gachibowli",
        "color": "#10B981",
        "stop_codes": ["SEC-01", "KOT-06", "CHM-07", "MDP-05", "TOL-24", "GCB-04"],
    },
    {
        "number": "218D",
        "name": "Miyapur – Ameerpet – Charminar",
        "color": "#F59E0B",
        "stop_codes": ["MYP-17", "KKP-08", "AMP-02", "PAN-09", "MDP-05", "KOT-06", "CHM-07"],
    },
    {
        "number": "127K",
        "name": "Kondapur – Jubilee Hills – Koti",
        "color": "#EC4899",
        "stop_codes": ["KND-16", "MDH-15", "HTC-03", "JBH-13", "BNJ-14", "LAK-10", "KOT-06"],
    },
    {
        "number": "290U",
        "name": "ECIL – Uppal – Secunderabad – Miyapur",
        "color": "#06B6D4",
        "stop_codes": ["ECIL-20", "UPL-21", "SEC-01", "ALW-19", "BAL-18", "KKP-08", "MYP-17"],
    },
    {
        "number": "107V",
        "name": "LB Nagar – Koti – Banjara Hills",
        "color": "#8B5CF6",
        "stop_codes": ["LBN-22", "DIL-23", "KOT-06", "NMP-11", "LAK-10", "BNJ-14", "JBH-13"],
    },
    {
        "number": "AJ1",
        "name": "Secunderabad – Shamshabad Airport (Pushpak)",
        "color": "#0EA5E9",
        "stop_codes": ["SEC-01", "LAK-10", "MDP-05", "RJN-26", "SHM-25"],
    },
]

HYDERABAD_BUSES = [
    {"plate_number": "TS-09-UA-1001", "route_number": "10H", "seg_idx": 0, "progress": 0.25, "speed": 30.0},
    {"plate_number": "TS-09-UA-1002", "route_number": "10H", "seg_idx": 3, "progress": 0.50, "speed": 34.0},
    {"plate_number": "TS-09-UB-4901", "route_number": "49M", "seg_idx": 0, "progress": 0.40, "speed": 26.0},
    {"plate_number": "TS-09-UB-4902", "route_number": "49M", "seg_idx": 3, "progress": 0.70, "speed": 28.0},
    {"plate_number": "TS-09-UC-2181", "route_number": "218D", "seg_idx": 1, "progress": 0.15, "speed": 32.0},
    {"plate_number": "TS-09-UC-2182", "route_number": "218D", "seg_idx": 4, "progress": 0.35, "speed": 25.0},
    {"plate_number": "TS-09-UD-1271", "route_number": "127K", "seg_idx": 1, "progress": 0.45, "speed": 29.0},
    {"plate_number": "TS-09-UD-1272", "route_number": "127K", "seg_idx": 4, "progress": 0.60, "speed": 31.0},
    {"plate_number": "TS-09-UE-2901", "route_number": "290U", "seg_idx": 1, "progress": 0.30, "speed": 33.0},
    {"plate_number": "TS-09-UE-2902", "route_number": "290U", "seg_idx": 4, "progress": 0.55, "speed": 27.0},
    {"plate_number": "TS-09-UF-1071", "route_number": "107V", "seg_idx": 0, "progress": 0.50, "speed": 28.0},
    {"plate_number": "TS-09-UF-1072", "route_number": "107V", "seg_idx": 3, "progress": 0.25, "speed": 30.0},
    {"plate_number": "TS-09-UG-7001", "route_number": "AJ1", "seg_idx": 1, "progress": 0.40, "speed": 38.0},
    {"plate_number": "TS-09-UG-7002", "route_number": "AJ1", "seg_idx": 3, "progress": 0.20, "speed": 36.0},
]


async def seed_database(session: AsyncSession) -> None:
    """Incrementally and idempotently seed Hyderabad stops, routes, and buses."""
    existing_stops = (await session.scalars(select(Stop))).all()
    stop_by_code: dict[str, Stop] = {s.code: s for s in existing_stops}

    added_stops = 0
    for item in HYDERABAD_STOPS:
        if item["code"] not in stop_by_code:
            stop = Stop(
                name=item["name"],
                code=item["code"],
                location=(item["lat"], item["lng"]),
                address=item["address"],
            )
            session.add(stop)
            stop_by_code[item["code"]] = stop
            added_stops += 1

    await session.flush()

    existing_routes = (await session.scalars(select(Route))).all()
    route_by_number: dict[str, tuple[Route, list[Stop]]] = {}
    for route in existing_routes:
        r_data = next((r for r in HYDERABAD_ROUTES if r["number"] == route.number), None)
        if r_data:
            ordered = [stop_by_code[c] for c in r_data["stop_codes"] if c in stop_by_code]
            route_by_number[route.number] = (route, ordered)

    added_routes = 0
    for r_data in HYDERABAD_ROUTES:
        if r_data["number"] not in route_by_number:
            ordered_stops = [stop_by_code[code] for code in r_data["stop_codes"]]
            route = Route(
                number=r_data["number"],
                name=r_data["name"],
                color=r_data["color"],
                start_stop_id=ordered_stops[0].id,
                end_stop_id=ordered_stops[-1].id,
            )
            session.add(route)
            await session.flush()

            for seq, stop in enumerate(ordered_stops):
                session.add(RouteStop(route_id=route.id, stop_id=stop.id, sequence=seq))

            route_by_number[r_data["number"]] = (route, ordered_stops)
            added_routes += 1

    existing_plates = set((await session.scalars(select(Bus.plate_number))).all())
    added_buses = 0
    for b_data in HYDERABAD_BUSES:
        if b_data["plate_number"] in existing_plates:
            continue
        route, ordered_stops = route_by_number[b_data["route_number"]]
        seg_idx = min(b_data["seg_idx"], len(ordered_stops) - 2)
        progress = b_data["progress"]
        s1 = ordered_stops[seg_idx]
        s2 = ordered_stops[seg_idx + 1]
        lat1, lng1 = s1.location
        lat2, lng2 = s2.location
        lat, lng = interpolate_coords(lat1, lng1, lat2, lng2, progress)
        heading = calculate_bearing(lat1, lng1, lat2, lng2)

        bus = Bus(
            plate_number=b_data["plate_number"],
            route_id=route.id,
            current_location=(lat, lng),
            heading=heading,
            speed_kmh=b_data["speed"],
            status="active",
            current_segment_idx=seg_idx,
            segment_progress=progress,
        )
        session.add(bus)
        added_buses += 1

    await session.commit()
    if added_stops or added_routes or added_buses:
        logger.info(
            "Seeded Hyderabad transit data (+%d stops, +%d routes, +%d buses).",
            added_stops,
            added_routes,
            added_buses,
        )
