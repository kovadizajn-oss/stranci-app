-- Prijave s weba: državljanstvo radnika (novo polje na obrascu kvantus.com)
alter table web_prijave add column if not exists drzavljanstvo text;
