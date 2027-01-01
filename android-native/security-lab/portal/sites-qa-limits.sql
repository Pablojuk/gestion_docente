create table android_qa_limits (
  minute integer not null,
  token text not null,
  attempts integer not null,
  primary key (minute, token)
);
