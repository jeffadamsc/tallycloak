import { useState } from "react";
import { storyLimit } from "../../packages/domain/story.ts";
import {
  fields,
  languagePlan,
  profileDefaults,
  titles,
  type Profile,
} from "../../packages/domain/profile.ts";
import type { State } from "../../packages/domain/model.ts";

type Story = NonNullable<State["story"]>;
export function BackstoryFields({
  story,
  change,
}: {
  story?: Story;
  change?: (next: Story) => void;
}) {
  return (
    <>
      <small>
        Both fields are optional. Include a past event or a person you would
        like to meet during play.
      </small>
      {(["shared", "private"] as const).map((key) => {
        const shared = key === "shared";
        return (
          <div key={key}>
            <label>
              {shared ? "Backstory for the GM" : "Private backstory"}
              <textarea
                name={key + "Story"}
                rows={4}
                maxLength={storyLimit}
                aria-describedby={"story-" + key}
                {...(change && story
                  ? {
                      value: story[key],
                      onChange: (e) =>
                        change({ ...story, [key]: e.target.value }),
                    }
                  : { defaultValue: story?.[key] })}
                placeholder={
                  shared
                    ? "My sister vanished during the miners’ strike. I’d like to find out why."
                    : "When I’m nervous, offer a bargain before drawing my sword."
                }
              />
            </label>
            <small id={"story-" + key}>
              {shared
                ? "Visible to the GM of every campaign where you select this character. Leave blank to share nothing."
                : "Only you can read this in the app. Your character backup includes both fields."}
            </small>
          </div>
        );
      })}
    </>
  );
}

export function LanguageField({
  s,
  value,
  change,
}: {
  s?: State;
  value?: string;
  change?: (value: string) => void;
}) {
  const [edited, edit] = useState(s?.profile?.languages ?? "");
  const text = change ? (value ?? "") : edited;
  const plan = s && languagePlan(s, text);
  return (
    <div>
      <label>
        Languages
        <textarea
          name="languages"
          rows={2}
          maxLength={4000}
          placeholder={plan?.granted.join(", ")}
          value={text}
          onChange={(e) => (change ?? edit)(e.target.value)}
        />
      </label>
      {plan && (
        <>
          <small>
            Granted by {s.build.ancestry} · {plan.base.join(", ")}
            {plan.druid && " · Druid grants Wildsong"}
            {!!plan.learned.length &&
              " · Learned at later levels · " + plan.learned.join(", ")}
          </small>
          <small>
            {plan.remaining} language{" "}
            {plan.remaining === 1 ? "choice" : "choices"} remaining
            {plan.sources.map(([source, n]) => " · " + source + " +" + n)}
            {plan.remaining > 0 &&
              !!plan.suggestions.length &&
              ". Suggestions include " + plan.suggestions.join(", ")}
          </small>
          <small>
            Leave blank for granted languages. To customize, list all languages
            separated by commas.
            {!!plan.omitted.length &&
              " Your list omits " + plan.omitted.join(", ") + "."}
          </small>
        </>
      )}
    </div>
  );
}

export function BuildDetails({
  s,
  story,
  changeStory,
  profile,
  changeProfile,
}: {
  s?: State;
  story: Story;
  changeStory: (next: Story) => void;
  profile: Profile;
  changeProfile: (next: Profile) => void;
}) {
  const defaults = s ? profileDefaults(s) : {};
  return (
    <div className="fieldblock" data-section="Backstory">
      <h3>Backstory</h3>
      <BackstoryFields story={story} change={changeStory} />
      <h3>Personal details</h3>
      <small>
        Optional and printable. Your ancestry and heritage suggest size and
        senses. Your background supplies training and Lore. Your class can grant
        languages. Custom entries replace those suggestions and stay as written
        when you change the build.
      </small>
      <LanguageField
        s={s}
        value={profile.languages}
        change={(languages) => changeProfile({ ...profile, languages })}
      />
      <details>
        <summary>Identity, appearance and other details</summary>
        <div className="pickgrid">
          {fields
            .filter((k) => k !== "languages")
            .map((k) => (
              <label key={k}>
                {k === "deity" ? "Deity on sheet" : titles[k]}
                <textarea
                  rows={1}
                  maxLength={4000}
                  name={k}
                  value={profile[k] ?? ""}
                  placeholder={defaults[k]}
                  onChange={(e) =>
                    changeProfile({ ...profile, [k]: e.target.value })
                  }
                />
              </label>
            ))}
        </div>
      </details>
    </div>
  );
}
