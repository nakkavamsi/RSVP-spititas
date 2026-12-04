alter table rsvps add column if not exists food_mode text not null default 'preset';
alter table rsvps add column if not exists food_pack text;
alter table rsvps add column if not exists meal_indian integer not null default 0;
alter table rsvps add column if not exists meal_quesadilla integer not null default 0;
alter table rsvps add column if not exists meal_hot_dog integer not null default 0;
alter table rsvps add column if not exists treat_count integer not null default 0;
alter table rsvps add column if not exists beverage_count integer not null default 0;
