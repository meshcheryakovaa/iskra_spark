begin;
select iskra.import_publications('[{"title":"Тест ИСКРА 71eb","year":2024,"doi":"https://doi.org/10.1234/TEST-71EB"},{"title":"Тест ИСКРА 71eb","abstract":"Проверка","tags":["наука"]},{"title":"Repeat","doi":"10.1234/test-71eb"},{"title":"  "}]');
select title,kind,tags,abstract from iskra.publications where doi='10.1234/test-71eb';
rollback;
