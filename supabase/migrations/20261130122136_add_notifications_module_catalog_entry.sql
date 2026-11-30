insert into public.platform_module_catalog(module_key,label,group_name,icon_name,is_active,sort_order)
values('notifications','Notifications','Communication','Bell',true,175)
on conflict(module_key) do update set
 label=excluded.label,
 group_name=excluded.group_name,
 icon_name=excluded.icon_name,
 is_active=excluded.is_active,
 sort_order=excluded.sort_order,
 updated_at=now();
