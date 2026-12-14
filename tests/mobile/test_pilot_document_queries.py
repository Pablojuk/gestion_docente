import unittest
from urllib.parse import parse_qs, urlencode, urlsplit

from pilot_document_queries import document_read
from pilot_permits import Rejected


class DocumentContracts(unittest.TestCase):
    def test_projection_and_scope_preserve_the_web_contract(self):
        query = urlencode({"select": "apellidos,nombres,matriculas!inner(id_matricula)",
                           "matriculas.periodo_id": "eq.P2026", "matriculas.curso_id": "eq.CUR-001",
                           "matriculas.paralelo_id": "eq.A", "order": "apellidos.asc,nombres.asc"})
        path, body = document_read({"path": "estudiantes", "method": "GET", "query": query})
        self.assertEqual(urlsplit(path).path, "/rest/v1/estudiantes")
        self.assertEqual(parse_qs(urlsplit(path).query)["matriculas.curso_id"], ["eq.CUR-001"])
        self.assertIsNone(body)

    def test_unauthorized_columns_and_missing_scope_are_denied(self):
        for query in ("select=*", "select=identificacion", "select=apellidos,nombres,matriculas!inner(id_matricula)"):
            with self.subTest(query=query), self.assertRaises(Rejected):
                document_read({"path": "estudiantes", "method": "GET", "query": query})

    def test_filters_and_response_size_limits(self):
        for query in ("select=rector,jornada&singleton=eq.true&select=*",
                      "select=rector,jornada&singleton=eq.true&or=(singleton.neq.true)",
                      "select=rector,jornada&singleton=eq.true&limit=10000000",
                      "select=rector,jornada&singleton=eq.true&limit=00"):
            with self.subTest(query=query), self.assertRaises(Rejected):
                document_read({"path": "institucion", "method": "GET", "query": query})

    def test_official_mutations_and_other_routes_remain_unavailable(self):
        body = {"p_matricula": "mat-1", "p_asignatura": "ASIG-001", "p_trimestre": "trim-1", "p_accion": "vista"}
        request = {"path": "rpc/gestionar_detalle_notas", "method": "POST", "query": "", "body": body}
        self.assertEqual(document_read(request), ("/rest/v1/rpc/gestionar_detalle_notas", body))
        for changed in ({"p_accion": "crear"}, {"p_accion": "revocar"}, {"p_version": "test"}):
            with self.subTest(changed=changed), self.assertRaises(Rejected):
                document_read({**request, "body": {**body, **changed}})
        with self.assertRaises(Rejected):
            document_read({**request, "path": "rpc/emitir_certificado_compartido"})
