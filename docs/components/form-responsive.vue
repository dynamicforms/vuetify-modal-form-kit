<template>
  <div class="demo-container">
    <v-card>
      <v-card-title>Responsive Form Layout</v-card-title>
      <v-card-text>
        <v-alert type="info" variant="tonal" border="start" class="mb-4">
          Resize your browser window to see how the form layout adapts to different screen sizes.
          <ul class="mt-2">
            <li>
              <strong>xs:</strong>
              the base layout
            </li>
            <li>
              <strong>sm, md, lg:</strong>
              a layout of their own
            </li>
            <li>
              <strong>xl:</strong>
              the lg layout
            </li>
          </ul>
        </v-alert>

        <v-chip class="mb-4" color="primary">Current breakpoint: {{ currentBreakpoint }}</v-chip>

        <form-render :layout="formBuilder" :components="components" />
      </v-card-text>
    </v-card>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue';
import { useDisplay } from 'vuetify';
import { VTextField, VTextarea, VSelect, VCheckbox } from 'vuetify/components';

import { FormBuilder, FormRender, FormBuilderBodyProp } from '../../src';

const formBuilder = new FormBuilder();

// Base layout: xs, and every breakpoint up to the first override (sm)
formBuilder
  .row({}, (row) =>
    row.col({ cols: 12 }, (col) =>
      col.component((cmpt) =>
        cmpt.generic('h4', { [FormBuilderBodyProp]: 'Registration', class: 'text-title-medium ma-0' }),
      ),
    ),
  )
  // Name, email, phone and address
  .row({}, (row) =>
    row.col({ cols: 12 }, (col) =>
      col.component((cmpt) =>
        cmpt.generic('VTextField', { label: 'Full Name', placeholder: 'John Doe', density: 'compact' }),
      ),
    ),
  )
  .row({}, (row) =>
    row.col({ cols: 12 }, (col) =>
      col.component((cmpt) =>
        cmpt.generic('VTextField', {
          label: 'Email',
          type: 'email',
          placeholder: 'john.doe@email.com',
          density: 'compact',
        }),
      ),
    ),
  )
  .row({}, (row) =>
    row.col({ cols: 12 }, (col) =>
      col.component((cmpt) =>
        cmpt.generic('VTextField', { label: 'Phone', placeholder: '+1 234 567 890', density: 'compact' }),
      ),
    ),
  )
  .row({}, (row) =>
    row.col({ cols: 12 }, (col) =>
      col.component((cmpt) =>
        cmpt.generic('VTextField', {
          label: 'Address',
          placeholder: 'E.g. Main Street 123, New York',
          density: 'compact',
        }),
      ),
    ),
  )
  // Confirmation field
  .row({}, (row) =>
    row.col({ cols: 12 }, (col) =>
      col.component((cmpt) =>
        cmpt.generic('VCheckbox', {
          label: 'I agree to the terms and conditions',
          density: 'compact',
          hideDetails: true,
        }),
      ),
    ),
  );

// md
formBuilder.breakpoint('md', (form) =>
  form
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h2', { [FormBuilderBodyProp]: 'Registration Form', class: 'text-headline-small ma-0' }),
        ),
      ),
    )
    // Personal Information - a different row layout
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h4', { [FormBuilderBodyProp]: 'Personal Information', class: 'text-title-medium ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'First Name', placeholder: 'Enter first name' })),
        )
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Last Name', placeholder: 'Enter last name' })),
        ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'SSN', placeholder: 'Enter social security number' }),
          ),
        )
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VSelect', {
              label: 'Gender',
              items: [
                { title: 'Male', value: 'M' },
                { title: 'Female', value: 'F' },
                { title: 'Prefer not to say', value: 'N' },
              ],
            }),
          ),
        ),
    )
    // Contact Information
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h4', { [FormBuilderBodyProp]: 'Contact Information', class: 'text-title-medium ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'Email', type: 'email', placeholder: 'email@domain.com' }),
          ),
        )
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Phone', placeholder: '+1 234 567 890' })),
        ),
    )
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('VSelect', {
            label: 'Preferred Contact Method',
            items: [
              { title: 'Email', value: 'email' },
              { title: 'Phone', value: 'phone' },
              { title: 'Mail', value: 'mail' },
            ],
          }),
        ),
      ),
    )
    // Address
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h4', { [FormBuilderBodyProp]: 'Address', class: 'text-title-medium ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 8 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Street', placeholder: 'Enter street name' })),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'House Number', placeholder: 'Enter number' })),
        ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Postal Code', placeholder: '12345' })),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'City', placeholder: 'Enter city' })),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Country', placeholder: 'USA' })),
        ),
    ),
);

// sm - mostly one field per row
formBuilder.breakpoint('sm', (form) =>
  form
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h3', { [FormBuilderBodyProp]: 'Registration Form', class: 'text-title-large ma-0' }),
        ),
      ),
    )
    // Personal Information
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h5', { [FormBuilderBodyProp]: 'Personal Information', class: 'text-title-small ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'First Name', placeholder: 'Enter first name', density: 'compact' }),
          ),
        )
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'Last Name', placeholder: 'Enter last name', density: 'compact' }),
          ),
        ),
    )
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('VTextField', { label: 'SSN', placeholder: 'Enter social security number', density: 'compact' }),
        ),
      ),
    )
    // Contact Information
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h5', { [FormBuilderBodyProp]: 'Contact Information', class: 'text-title-small ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('VTextField', {
            label: 'Email',
            type: 'email',
            placeholder: 'email@domain.com',
            density: 'compact',
          }),
        ),
      ),
    )
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('VTextField', { label: 'Phone', placeholder: '+1 234 567 890', density: 'compact' }),
        ),
      ),
    )
    // Address
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h5', { [FormBuilderBodyProp]: 'Address', class: 'text-title-small ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('VTextField', {
            label: 'Street and Number',
            placeholder: 'E.g. Main Street 123',
            density: 'compact',
          }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'Postal Code', placeholder: '12345', density: 'compact' }),
          ),
        )
        .col({ cols: 8 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'City', placeholder: 'New York', density: 'compact' }),
          ),
        ),
    )
    // Notes
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('VTextarea', {
            label: 'Additional Notes',
            placeholder: 'Enter any notes',
            rows: 2,
            density: 'compact',
          }),
        ),
      ),
    ),
);

// lg and xl: up to 4 fields in a row
formBuilder.breakpoint('lg', (form) =>
  form
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h2', { [FormBuilderBodyProp]: 'Registration Form', class: 'text-headline-small ma-0' }),
        ),
      ),
    )
    // Personal Information
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h4', { [FormBuilderBodyProp]: 'Personal Information', class: 'text-title-medium ma-0' }),
        ),
      ),
    )
    // 4 fields in a row
    .row({}, (row) =>
      row
        .col({ cols: 3 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'First Name', placeholder: 'Enter first name' })),
        )
        .col({ cols: 3 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Last Name', placeholder: 'Enter last name' })),
        )
        .col({ cols: 3 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'SSN', placeholder: 'Enter social security number' }),
          ),
        )
        .col({ cols: 3 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VSelect', {
              label: 'Gender',
              items: [
                { title: 'Male', value: 'M' },
                { title: 'Female', value: 'F' },
                { title: 'Prefer not to say', value: 'N' },
              ],
            }),
          ),
        ),
    )
    // Contact Information
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h4', { [FormBuilderBodyProp]: 'Contact Information', class: 'text-title-medium ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VTextField', { label: 'Email', type: 'email', placeholder: 'email@domain.com' }),
          ),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Phone', placeholder: '+1 234 567 890' })),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VSelect', {
              label: 'Preferred Contact Method',
              items: [
                { title: 'Email', value: 'email' },
                { title: 'Phone', value: 'phone' },
                { title: 'Mail', value: 'mail' },
              ],
            }),
          ),
        ),
    )
    // Address
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h4', { [FormBuilderBodyProp]: 'Address', class: 'text-title-medium ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 8 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Street', placeholder: 'Enter street name' })),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'House Number', placeholder: 'Enter number' })),
        ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Postal Code', placeholder: '12345' })),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'City', placeholder: 'Enter city' })),
        )
        .col({ cols: 4 }, (col) =>
          col.component((cmpt) => cmpt.generic('VTextField', { label: 'Country', placeholder: 'USA' })),
        ),
    )
    // Additional Information
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('h4', { [FormBuilderBodyProp]: 'Additional Information', class: 'text-title-medium ma-0' }),
        ),
      ),
    )
    .row({}, (row) =>
      row
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VSelect', {
              label: 'Education',
              items: [
                { title: 'High School', value: 'high_school' },
                { title: 'Associate Degree', value: 'associate' },
                { title: "Bachelor's Degree", value: 'bachelor' },
                { title: "Master's Degree", value: 'master' },
                { title: 'Doctorate', value: 'doctorate' },
              ],
            }),
          ),
        )
        .col({ cols: 6 }, (col) =>
          col.component((cmpt) =>
            cmpt.generic('VSelect', {
              label: 'Status',
              items: [
                { title: 'Student', value: 'student' },
                { title: 'Employed', value: 'employed' },
                { title: 'Retired', value: 'retired' },
                { title: 'Other', value: 'other' },
              ],
            }),
          ),
        ),
    )
    .row({}, (row) =>
      row.col({ cols: 12 }, (col) =>
        col.component((cmpt) =>
          cmpt.generic('VTextarea', {
            label: 'Additional Notes',
            placeholder: 'Enter any additional notes or comments',
            rows: 3,
          }),
        ),
      ),
    ),
);

// The components the layout names
const components = { VTextField, VTextarea, VSelect, VCheckbox };

// The current breakpoint, shown above the form
const display = useDisplay();
const currentBreakpoint = computed(() => display.name.value);
</script>

<style scoped>
.demo-container {
  margin-bottom: 20px;
}
</style>
