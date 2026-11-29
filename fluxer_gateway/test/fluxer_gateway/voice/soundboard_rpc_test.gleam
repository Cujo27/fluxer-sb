// SPDX-License-Identifier: AGPL-3.0-or-later

import fluxer_gateway/core/guild
import fluxer_gateway/core/id
import fluxer_gateway/core/voice_state
import fluxer_gateway/nif
import fluxer_gateway/perms
import fluxer_gateway/voice/call/state as call_state
import fluxer_gateway/voice/entry
import fluxer_gateway/voice/guild_rpc
import fluxer_gateway/voice/guild_state
import fluxer_gateway/voice/rpc
import gleam/dict
import gleam/dynamic/decode
import gleam/erlang/process
import gleam/json
import gleam/list
import gleam/option.{None, Some}
import support/voice_ids

fn channel() -> id.ChannelId {
  let assert Ok(value) = id.channel_id(10)
  value
}

fn guild_id() -> id.GuildId {
  let assert Ok(value) = id.guild_id(900)
  value
}

fn active(connection: String) -> entry.Entry {
  let assert Ok(user) = id.user_id(1)
  entry.new(
    user:,
    guild: Some(guild_id()),
    channel: channel(),
    connection_id: voice_ids.conn(connection),
    session_id: Some("session"),
    flags: entry.no_flags(),
    mute: False,
    deaf: False,
  )
}

fn states() -> List(entry.Entry) {
  [
    active("active"),
    active("muted") |> entry.set_flag(voice_state.Mute, True),
    active("deafened") |> entry.set_flag(voice_state.Deaf, True),
    active("self-deafened") |> entry.set_flag(voice_state.SelfDeaf, True),
    active("suppressed") |> entry.set_flag(voice_state.Suppress, True),
  ]
}

fn access_decoder() -> decode.Decoder(#(Bool, Bool, Bool, Bool)) {
  use mute <- decode.field("mute", decode.bool)
  use deaf <- decode.field("deaf", decode.bool)
  use self_deaf <- decode.field("self_deaf", decode.bool)
  use suppress <- decode.field("suppress", decode.bool)
  decode.success(#(mute, deaf, self_deaf, suppress))
}

fn assert_access_flags(response: json.Json) -> Nil {
  let assert Ok(states) =
    json.parse(
      json.to_string(response),
      decode.at(["voice_states"], decode.list(access_decoder())),
    )
  assert list.length(states) == 5
  list.each(
    [
      #(False, False, False, False),
      #(True, False, False, False),
      #(False, True, False, False),
      #(False, False, True, False),
      #(False, False, False, True),
    ],
    fn(flags) {
      assert list.contains(states, flags)
    },
  )
}

pub fn call_rpc_preserves_soundboard_access_flags_test() {
  let assert Ok(message) = id.message_id(1)
  let view =
    call_state.View(
      channel: channel(),
      message:,
      region: None,
      ringing: [],
      recipients: [],
      voice_states: [],
      connections: states(),
      created_at: 0,
    )
  assert_access_flags(rpc.call_voice_states(view, channel()))
}

pub fn guild_rpc_preserves_soundboard_access_flags_and_channel_scope_test() {
  let assert Ok(Nil) = nif.load()
  let #(_, reader) = perms.new(guild_id(), process.self())
  let ctx =
    guild_state.Ctx(
      facts: guild.facts(
        id: guild_id(),
        owner: None,
        nsfw_level: guild.NsfwDefault,
        features: [],
        member_count: 0,
      ),
      reader:,
      member: fn(_) { None },
      channel: fn(_) { None },
      sessions_of: fn(_) { [] },
      now_ms: 0,
      notify: fn(_) { Nil },
      notify_after: fn(_, _) { Nil },
    )
  let assert Ok(other_channel) = id.channel_id(20)
  let other =
    active("other-channel")
    |> entry.set_channel(Some(other_channel))
  let state =
    guild_state.State(
      ..guild_state.new(guild_id()),
      states: voice_ids.entries([other, ..states()]),
    )
  let #(_, response) =
    guild_rpc.handle(
      guild_state.start(state),
      ctx,
      guild_state.ChannelStates(channel()),
    )
  let assert Ok(response) = response
  assert_access_flags(response)
}

pub fn rpc_serialization_preserves_routing_and_omits_private_fields_test() {
  let value = active("routed") |> entry.set_routing(Some("eu"), Some("sfu-1"))
  let assert Ok(fields) =
    json.parse(
      json.to_string(entry.rpc_json(value, channel())),
      decode.dict(decode.string, decode.dynamic),
    )
  assert dict.size(fields) == 9
  assert dict.has_key(fields, "region_id")
  assert dict.has_key(fields, "server_id")
  assert !dict.has_key(fields, "session_id")
  assert !dict.has_key(fields, "member")
  let assert Ok(without_routing) =
    json.parse(
      json.to_string(entry.rpc_json(active("active"), channel())),
      decode.dict(decode.string, decode.dynamic),
    )
  assert dict.size(without_routing) == 7
}
